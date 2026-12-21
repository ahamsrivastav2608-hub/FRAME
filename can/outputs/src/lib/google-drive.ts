import { open } from "node:fs/promises";
import { SignJWT, importPKCS8 } from "jose";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const UPLOAD_ENDPOINT =
  "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,webViewLink";
const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MiB (multiple of 256 KiB required by Drive resumable API)

export interface DriveUploadInput {
  filePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface DriveUploadResult {
  fileId: string;
  name: string;
  webViewLink: string;
}

export function getDriveConfig() {
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL?.trim() ?? "";
  const privateKey = (process.env.GOOGLE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n").trim();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() ?? "";
  return { clientEmail, privateKey, folderId };
}

export function isGoogleDriveConfigured(): boolean {
  const { clientEmail, privateKey, folderId } = getDriveConfig();
  return Boolean(clientEmail && privateKey && folderId);
}

export async function getDriveAccessToken(clientEmail: string, privateKey: string): Promise<string> {
  const key = await importPKCS8(privateKey, "RS256");
  const assertion = await new SignJWT({ scope: DRIVE_SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(clientEmail)
    .setSubject(clientEmail)
    .setAudience(TOKEN_ENDPOINT)
    .setIssuedAt()
    .setExpirationTime("55m")
    .sign(key);

  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google OAuth token exchange failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("Google OAuth response did not include an access_token.");
  }
  return data.access_token;
}

/**
 * Uploads a staged local video file into the configured Google Drive folder
 * using Google Drive's resumable upload protocol.
 */
export async function uploadFileToDrive(input: DriveUploadInput): Promise<DriveUploadResult> {
  const { clientEmail, privateKey, folderId } = getDriveConfig();
  if (!clientEmail || !privateKey || !folderId) {
    throw new Error(
      "Google Drive credentials are not configured (set GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, and GOOGLE_DRIVE_FOLDER_ID)."
    );
  }

  const token = await getDriveAccessToken(clientEmail, privateKey);

  const initRes = await fetch(UPLOAD_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": input.mimeType,
      "X-Upload-Content-Length": String(input.sizeBytes),
    },
    body: JSON.stringify({
      name: input.fileName,
      parents: [folderId],
    }),
  });

  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error(`Google Drive resumable session init failed (${initRes.status}): ${errText}`);
  }

  const uploadUri = initRes.headers.get("location");
  if (!uploadUri) {
    throw new Error("Google Drive resumable session response did not include a Location header.");
  }

  const handle = await open(input.filePath, "r");
  try {
    let offset = 0;
    let uploaded: { id?: string; name?: string; webViewLink?: string } | null = null;

    while (offset < input.sizeBytes) {
      const length = Math.min(CHUNK_SIZE, input.sizeBytes - offset);
      const buffer = Buffer.allocUnsafe(length);
      const { bytesRead } = await handle.read(buffer, 0, length, offset);
      if (bytesRead === 0) {
        throw new Error("Unexpected EOF while reading staged video file.");
      }

      const chunk = bytesRead === length ? buffer : buffer.subarray(0, bytesRead);
      const end = offset + bytesRead - 1;

      const chunkRes = await fetch(uploadUri, {
        method: "PUT",
        headers: {
          "Content-Type": input.mimeType,
          "Content-Length": String(bytesRead),
          "Content-Range": `bytes ${offset}-${end}/${input.sizeBytes}`,
        },
        body: new Uint8Array(chunk),
      });

      if (chunkRes.status === 308) {
        offset += bytesRead;
        continue;
      }

      if (!chunkRes.ok) {
        const errText = await chunkRes.text();
        throw new Error(`Google Drive chunk upload failed (${chunkRes.status}): ${errText}`);
      }

      uploaded = (await chunkRes.json()) as { id?: string; name?: string; webViewLink?: string };
      offset += bytesRead;
    }

    if (!uploaded?.id) {
      throw new Error("Google Drive upload completed without returning a file ID.");
    }

    return {
      fileId: uploaded.id,
      name: uploaded.name ?? input.fileName,
      webViewLink: uploaded.webViewLink ?? `https://drive.google.com/file/d/${uploaded.id}/view`,
    };
  } finally {
    await handle.close();
  }
}
