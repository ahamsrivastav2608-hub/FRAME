"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Clapperboard,
  Clock3,
  ExternalLink,
  Film,
  Loader2,
  RefreshCw,
  UserRound,
} from "lucide-react";

interface UserInfo {
  id: string;
  fullName: string;
  email: string;
  authSource: "frame" | "neon_auth";
}

interface SubmissionInfo {
  id: string;
  videoUrl: string;
  videoName: string | null;
  status: "SUBMITTED" | "UNDER_REVIEW" | "SELECTED" | "REJECTED";
  submittedAt: string;
  updatedAt: string;
}

interface DriveJobInfo {
  id: string;
  status: "PENDING" | "PROCESSING" | "COMPLETE" | "FAILED";
  attempts: number;
  lastError: string | null;
}

interface EventSettingsInfo {
  eventName: string;
  topic: string;
  deadline: string | null;
  submissionsOpen: boolean;
  maxFileSizeMb: number;
  allowedFormats: string[];
}

interface DashboardPayload {
  user: UserInfo;
  submission: SubmissionInfo | null;
  driveJob: DriveJobInfo | null;
  eventSettings: EventSettingsInfo | null;
  driveConfigured: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDeadline(iso: string | null | undefined): string {
  if (!iso) return "OPEN CALL";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "OPEN CALL";
  return d
    .toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    .toUpperCase();
}

export default function Student() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [driveUrl, setDriveUrl] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [submittingLink, setSubmittingLink] = useState(false);
  const [retryingDrive, setRetryingDrive] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const loadState = useCallback(async (syncInput = false) => {
    try {
      setLoadError(false);
      const res = await fetch("/api/submissions", { cache: "no-store" });
      if (res.status === 401) {
        setUnauthenticated(true);
        setData(null);
        return;
      }
      if (!res.ok) { setLoadError(true); return; }
      const json = (await res.json()) as DashboardPayload;
      setUnauthenticated(false);
      setData(json);
      if (syncInput && json.submission?.videoUrl.startsWith("https://")) {
        setDriveUrl(json.submission.videoUrl);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState(true);
  }, [loadState]);

  useEffect(() => {
    const jobStatus = data?.driveJob?.status;
    if (!data?.driveConfigured || (jobStatus !== "PENDING" && jobStatus !== "PROCESSING")) {
      return;
    }
    const id = setInterval(() => {
      void loadState(false);
    }, 3000);
    return () => clearInterval(id);
  }, [data?.driveConfigured, data?.driveJob?.status, loadState]);

  const handleVideoUpload = (file: File | undefined) => {
    if (!file) return;
    setFeedback(null);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/submissions/upload");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploadProgress(null);
      let body: { error?: string; driveConfigured?: boolean } = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        // ignore non-JSON parse failure
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        setFeedback({
          kind: "ok",
          text: body.driveConfigured
            ? `Uploaded "${file.name}". Uploading to Google Drive in the background...`
            : `Staged "${file.name}" and queued the Drive upload job. Configure GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, and GOOGLE_DRIVE_FOLDER_ID to finish syncing to Google Drive.`,
        });
        void loadState(false);
      } else {
        setFeedback({ kind: "err", text: body.error || "Video upload failed." });
      }
    };

    xhr.onerror = () => {
      setUploadProgress(null);
      setFeedback({ kind: "err", text: "Network error while uploading video." });
    };

    xhr.send(formData);
  };

  const handleDriveLinkSubmit = async () => {
    setFeedback(null);
    setSubmittingLink(true);
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl: driveUrl }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Could not save Drive link." });
        return;
      }
      setFeedback({ kind: "ok", text: "Google Drive submission link saved." });
      await loadState(false);
    } catch {
      setFeedback({ kind: "err", text: "Network error while saving Drive link." });
    } finally {
      setSubmittingLink(false);
    }
  };

  const handleRetryDriveSync = async () => {
    setFeedback(null);
    setRetryingDrive(true);
    try {
      const res = await fetch("/api/submissions/process", { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        summary?: { completed: number; deferred: number; failed: number };
        driveJob?: DriveJobInfo | null;
      };
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Could not run Drive upload worker." });
        return;
      }
      if (json.summary && json.summary.completed > 0) {
        setFeedback({ kind: "ok", text: "Video uploaded to Google Drive successfully." });
      } else if (json.driveJob?.lastError) {
        setFeedback({ kind: "err", text: json.driveJob.lastError });
      }
      await loadState(false);
    } finally {
      setRetryingDrive(false);
    }
  };

  const userName = data?.user.fullName ?? "Creator";
  const firstName = userName.split(/\s+/)[0] || "Creator";
  const initials = getInitials(userName);
  const eventName =
    data?.eventSettings?.eventName && data.eventSettings.eventName !== "[Event Name]"
      ? data.eventSettings.eventName
      : "FRAME / 01";
  const allowedFormats = data?.eventSettings?.allowedFormats?.length
    ? data.eventSettings.allowedFormats.map((f) => f.toUpperCase()).join(" or ")
    : "MP4 or MOV";
  const maxSizeMb = data?.eventSettings?.maxFileSizeMb ?? 500;
  const submissionStatusLabel = data?.submission
    ? data.submission.status.replaceAll("_", " ")
    : "NOT SUBMITTED";
  const isUploading = uploadProgress !== null;
  const submissionsClosed = data?.eventSettings?.submissionsOpen === false ||
    Boolean(data?.eventSettings?.deadline && new Date(data.eventSettings.deadline).getTime() < Date.now());
  const isStagedPending =
    Boolean(data?.submission?.videoUrl.startsWith("staged://")) ||
    data?.driveJob?.status === "PENDING" ||
    data?.driveJob?.status === "PROCESSING";

  return (
    <main className="dashboard">
      <aside className="side">
        <Link className="wordmark" href="/">
          FRAME<span>®</span>
        </Link>
        <div className="side-label">YOUR SPACE</div>
        <Link className="side-item current" href="/student">
          <Film size={16} /> My submission
        </Link>
        <Link className="side-item" href="/account">
          <UserRound size={16} /> My profile
        </Link>
        <div className="side-bottom">
          <div className="profile-dot">{initials}</div>
          <div>
            <b>{userName}</b>
            <small>{data?.user.email ?? "Student creator"}</small>
          </div>
          <Link href="/account" aria-label="Account">
            ↗
          </Link>
        </div>
      </aside>

      <section className="dash-main">
        <div className="dash-top">
          <span>
            STUDENT DASHBOARD <i>/</i> MY SUBMISSION
          </span>
          <Link href="/">
            VIEW THE CHALLENGE <ArrowUpRight size={13} />
          </Link>
        </div>

        <div className="dash-welcome">
          <div className="section-kicker">YOUR FRAME IS IN MOTION</div>
          <h1>
            Hey, {firstName}
            <span>.</span>
          </h1>
          <p className="muted">Here’s where your film’s journey begins.</p>
        </div>

        {loading ? (
          <div className="submit-panel">
            <p className="muted">Loading your submission details…</p>
          </div>
        ) : loadError ? (
          <div className="submit-panel">
            <p role="alert">We couldn’t load your dashboard.</p>
            <button className="button button-primary" onClick={() => void loadState(true)}>Try again</button>
          </div>
        ) : unauthenticated ? (
          <div className="submit-panel">
            <div className="submit-panel-head">
              <div>
                <div className="section-kicker">SIGN IN REQUIRED</div>
                <h2>
                  Sign in to
                  <br />
                  upload your film.
                </h2>
              </div>
              <div className="upload-symbol">
                <Clapperboard size={28} />
              </div>
            </div>
            <p className="muted">
              Log in or create an account so your uploaded video and Google Drive submission link are linked to you.
            </p>
            <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
              <Link href="/auth/sign-in" className="button button-primary">
                Sign in with Neon Auth <ArrowUpRight size={15} />
              </Link>
              <Link href="/auth/sign-up" className="button">
                Create account <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="dash-stats">
              <div>
                <span>CHALLENGE</span>
                <b>{eventName}</b>
              </div>
              <div>
                <span>SUBMISSION STATUS</span>
                <b className="status-pill">
                  <i /> {submissionStatusLabel}
                </b>
              </div>
              <div>
                <span>DEADLINE</span>
                <b>{formatDeadline(data?.eventSettings?.deadline)}</b>
              </div>
            </div>

            <div className="submit-panel">
              <div className="submit-panel-head">
                <div>
                  <div className="section-kicker">01 — YOUR FILM</div>
                  <h2>
                    Ready when
                    <br />
                    you are.
                  </h2>
                </div>
                <div className="upload-symbol">
                  <Clapperboard size={28} />
                </div>
              </div>
              <p className="muted">
                Submit your original 1–3 minute film. Upload a video file or paste a public Google Drive link.
              </p>
              {submissionsClosed && <p className="inline-note" role="status">Submissions are currently closed. Your existing entry will appear below.</p>}

              <div
                className="upload-zone"
                onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                  e.preventDefault();
                    if (!submissionsClosed) handleVideoUpload(e.dataTransfer.files?.[0]);
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp4,.mov,video/mp4,video/quicktime"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    handleVideoUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <div className="upload-icon">
                  {isUploading ? <Loader2 size={20} /> : <Film size={20} />}
                </div>
                <b>
                  {isUploading
                    ? `Uploading video (${uploadProgress}%)…`
                    : data?.submission?.videoName || "Your film goes here"}
                </b>
                <span>
                  {allowedFormats} · up to {maxSizeMb} MB
                </span>
                <button
                  type="button"
                  disabled={isUploading || submissionsClosed}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUploading ? `Uploading ${uploadProgress}%` : "Choose a video"}{" "}
                  <ArrowUpRight size={14} />
                </button>
                <small>or paste a Google Drive link instead</small>
              </div>

              <div className="link-row">
                <input
                  value={driveUrl}
                  onChange={(e) => setDriveUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/..."
                  aria-label="Google Drive video link"
                />
                <button
                  type="button"
                  disabled={submittingLink || submissionsClosed || !driveUrl.trim()}
                  onClick={() => void handleDriveLinkSubmit()}
                >
                  {submittingLink ? "Saving…" : "Submit link"}
                </button>
              </div>

              {feedback && (
                <p
                  className="inline-note"
                  role="status"
                  style={
                    feedback.kind === "ok"
                      ? { background: "#eef5df", color: "#2d4017", marginTop: 14 }
                      : { marginTop: 14 }
                  }
                >
                  {feedback.text}
                </p>
              )}

              {data?.submission && (
                <div
                  style={{
                    marginTop: 14,
                    padding: "12px 14px",
                    background: "#fafaf7",
                    border: "1px solid #e7e9e2",
                    fontSize: 12,
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div>
                    <strong>Current entry:</strong>{" "}
                    {data.submission.videoName || "Google Drive submission"}
                  </div>
                  {data.submission.videoUrl.startsWith("https://") ? (
                    <div>
                      <a
                        href={data.submission.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: "inline-flex", alignItems: "center", gap: 4, textDecoration: "underline" }}
                      >
                        Open Drive link <ExternalLink size={12} />
                      </a>
                    </div>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <span>
                        Drive sync status:{" "}
                        <strong>{data.driveJob?.status ?? (isStagedPending ? "PENDING" : "QUEUED")}</strong>
                        {data.driveJob?.lastError ? ` — ${data.driveJob.lastError}` : ""}
                      </span>
                      <button
                        type="button"
                        disabled={retryingDrive}
                        onClick={() => void handleRetryDriveSync()}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          padding: "4px 10px",
                          border: "1px solid #d6d7ce",
                          background: "#fff",
                          cursor: "pointer",
                          fontSize: 11,
                        }}
                      >
                        <RefreshCw size={11} /> {retryingDrive ? "Syncing…" : "Retry Drive sync"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="panel-foot">
                <Clock3 size={14} /> You can replace your submission any time before the deadline.
              </div>
            </div>

            <div className="dash-tip">
              <span>✳</span>
              <div>
                <b>A tiny reminder</b>
                <p>
                  If pasting a Drive link manually, make sure it is set to “Anyone with the link can view” so our reviewers can watch.
                </p>
              </div>
              <Link href="/account" aria-label="Account profile">
                <ExternalLink size={14} />
              </Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
