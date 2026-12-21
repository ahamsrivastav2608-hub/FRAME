import { createWriteStream } from "node:fs";
import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import Busboy from "busboy";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { resolveCurrentUser } from "@/lib/current-user";
import { isGoogleDriveConfigured } from "@/lib/google-drive";
import { assertSubmissionsOpen } from "@/lib/submission-helpers";
import { scheduleDriveUploadDrain } from "@/lib/submission-worker";

export const runtime = "nodejs";

interface ParsedUpload {
  stagedPath: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

function sanitizeFileName(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]+/g, "_");
  return base || "submission.mp4";
}

async function streamMultipartUpload(
  req: Request,
  userId: string,
  allowedFormats: string[],
  maxBytes: number
): Promise<ParsedUpload> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    throw Object.assign(new Error("Expected multipart/form-data request."), { status: 400 });
  }
  if (!req.body) {
    throw Object.assign(new Error("Missing upload request body."), { status: 400 });
  }

  const uploadsDir = path.resolve(process.cwd(), ".uploads");
  await mkdir(uploadsDir, { recursive: true });

  return new Promise<ParsedUpload>((resolve, reject) => {
    const busboy = Busboy({
      headers: { "content-type": contentType },
      limits: { files: 1, fileSize: maxBytes },
    });

    let settled = false;
    let fileSeen = false;
    let stagedPath = "";
    let writeStream: ReturnType<typeof createWriteStream> | null = null;
    let sizeBytes = 0;
    let originalName = "";
    let mimeType = "application/octet-stream";

    const fail = async (err: Error & { status?: number }) => {
      if (settled) return;
      settled = true;
      if (writeStream) {
        writeStream.destroy();
      }
      if (stagedPath) {
        await unlink(stagedPath).catch(() => {});
      }
      reject(err);
    };

    busboy.on("file", (_field, file, info) => {
      if (fileSeen) {
        file.resume();
        return;
      }
      fileSeen = true;

      originalName = path.basename(info.filename || "submission.mp4");
      const ext = path.extname(originalName).replace(/^\./, "").toLowerCase();
      const allowed = allowedFormats.map((f) => f.toLowerCase());
      if (!ext || !allowed.includes(ext)) {
        file.resume();
        void fail(
          Object.assign(
            new Error(`Unsupported file format ".${ext || "unknown"}". Allowed: ${allowed.join(", ")}.`),
            { status: 400 }
          )
        );
        return;
      }

      mimeType = info.mimeType || (ext === "mov" ? "video/quicktime" : "video/mp4");
      const uniqueName = `${userId}-${Date.now()}-${sanitizeFileName(originalName)}`;
      stagedPath = path.join(uploadsDir, uniqueName);
      writeStream = createWriteStream(stagedPath);

      file.on("data", (chunk: Buffer) => {
        sizeBytes += chunk.length;
      });

      file.on("limit", () => {
        void fail(
          Object.assign(
            new Error(`File exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))} MB.`),
            { status: 413 }
          )
        );
      });

      file.on("error", (err) => {
        void fail(Object.assign(err, { status: 400 }));
      });

      writeStream.on("error", (err) => {
        void fail(Object.assign(err, { status: 500 }));
      });

      file.pipe(writeStream);
    });

    busboy.on("error", (err: Error) => {
      void fail(Object.assign(err, { status: 400 }));
    });

    busboy.on("finish", () => {
      if (settled) return;
      if (!fileSeen || !writeStream) {
        void fail(Object.assign(new Error("Select a video file to upload."), { status: 400 }));
        return;
      }

      const finishResolve = () => {
        if (settled) return;
        if (sizeBytes === 0) {
          void fail(Object.assign(new Error("Uploaded file is empty."), { status: 400 }));
          return;
        }
        settled = true;
        resolve({ stagedPath, originalName, mimeType, sizeBytes });
      };

      if (writeStream.writableFinished) {
        finishResolve();
      } else {
        writeStream.once("finish", finishResolve);
      }
    });

    const nodeStream = Readable.fromWeb(req.body as unknown as NodeReadableStream);
    nodeStream.on("error", (err) => {
      void fail(Object.assign(err instanceof Error ? err : new Error("Upload stream aborted."), { status: 400 }));
    });
    nodeStream.pipe(busboy);
  });
}

export async function POST(req: Request) {
  const user = await resolveCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  const openCheck = await assertSubmissionsOpen();
  if (!openCheck.ok) {
    return NextResponse.json({ error: openCheck.error }, { status: openCheck.status });
  }

  const maxFileSizeMb = openCheck.settings?.maxFileSizeMb ?? 500;
  const allowedFormats = openCheck.settings?.allowedFormats?.length
    ? openCheck.settings.allowedFormats
    : ["mp4", "mov"];

  let upload: ParsedUpload;
  try {
    upload = await streamMultipartUpload(
      req,
      user.id,
      allowedFormats,
      maxFileSizeMb * 1024 * 1024
    );
  } catch (err) {
    const status = (err as { status?: number })?.status ?? 400;
    const message = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ error: message }, { status });
  }

  try {
    const stagedUri = `staged://${path.basename(upload.stagedPath)}`;
    const submission = await db.submission.upsert({
      where: { userId: user.id },
      update: {
        videoUrl: stagedUri,
        videoName: upload.originalName,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
      create: {
        userId: user.id,
        videoUrl: stagedUri,
        videoName: upload.originalName,
      },
    });

    await db.backgroundJob.updateMany({
      where: {
        type: "DRIVE_UPLOAD",
        status: "PENDING",
        payload: { path: ["userId"], equals: user.id },
      },
      data: {
        status: "FAILED",
        lastError: "Replaced by newer video upload.",
      },
    });

    const driveFileName = `${user.fullName.replace(/[^a-zA-Z0-9._-]+/g, "_")}-${upload.originalName}`;
    const job = await db.backgroundJob.create({
      data: {
        type: "DRIVE_UPLOAD",
        status: "PENDING",
        payload: {
          submissionId: submission.id,
          userId: user.id,
          filePath: upload.stagedPath,
          fileName: driveFileName,
          mimeType: upload.mimeType,
          sizeBytes: upload.sizeBytes,
        },
      },
      select: {
        id: true,
        status: true,
        attempts: true,
        lastError: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    scheduleDriveUploadDrain();

    return NextResponse.json(
      {
        ok: true,
        submission,
        driveJob: job,
        driveConfigured: isGoogleDriveConfigured(),
      },
      { status: 202 }
    );
  } catch {
    await unlink(upload.stagedPath).catch(() => {});
    return NextResponse.json(
      { error: "Could not save your uploaded video. Please try again." },
      { status: 500 }
    );
  }
}
