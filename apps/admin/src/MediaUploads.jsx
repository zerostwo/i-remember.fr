import { useEffect, useRef, useState } from "react";
import { CircleCheck, File, Images, Info, Upload, X } from "lucide-react";
import { Button } from "@i-remember/ui";
import {
  audioLimits,
  mediaAccept,
  videoLimits,
} from "../../../packages/config/src/media-limits.js";
import { kinds, mediaThumbnailUrl, prepareUploads } from "./media-model.js";

const phaseLabels = {
  queued: "Queued",
  uploading: "Uploading",
  processing: "Processing",
  transcoding: "Converting",
  finishing: "Finishing",
  complete: "Finishing",
  ready: "Ready",
  failed: "Failed",
  cancelled: "Cancelled",
};

export function useUploads({ onUpload, onBusy, onFile, remaining = Infinity }) {
  const [jobs, setJobs] = useState([]);
  const [warning, setWarning] = useState("");
  const [open, setOpen] = useState(false);
  const running = useRef(null);
  const latest = useRef(null);
  latest.current = { onUpload, onBusy, onFile, remaining };
  useEffect(
    () => () => {
      if (running.current) {
        running.current.controller?.abort();
        running.current = null;
        latest.current.onBusy?.(false);
      }
    },
    [],
  );

  // Process files serially so conversions never race and selection order remains stable.
  async function run(batch) {
    if (running.current || !batch.length) return;
    setWarning("");
    const pending = batch.filter((job) => job.phase === "queued");
    if (pending.length > latest.current.remaining) {
      setWarning(`Choose up to ${latest.current.remaining} more files for this memory.`);
      return;
    }
    setJobs(batch);
    setOpen(true);
    const run = { controller: null };
    running.current = run;
    latest.current.onBusy?.(true);
    for (const job of pending) {
      if (running.current !== run) return;
      const controller = new AbortController();
      run.controller = controller;
      const report = (patch) => {
        if (running.current === run) {
          setJobs((previous) =>
            previous.map((item) => (item.key === job.key ? { ...item, ...patch } : item)),
          );
        }
      };
      try {
        report({ phase: "uploading", percent: 0 });
        const saved = await latest.current.onUpload(job.file, controller.signal, report);
        if (running.current !== run) return;
        const record = { ...saved, id: saved.mediaId, usageCount: saved.usageCount ?? 0 };
        report({ phase: "ready", asset: record, file: null });
        latest.current.onFile?.(record);
      } catch (err) {
        const error =
          err.message === "rate_limited"
            ? "Too many uploads. Try again later."
            : err.message || "Upload failed.";
        report(controller.signal.aborted ? { phase: "cancelled" } : { phase: "failed", error });
      }
    }
    if (running.current === run) {
      running.current = null;
      latest.current.onBusy?.(false);
    }
  }

  const ready = jobs.filter((job) => job.phase === "ready").map((job) => job.asset);
  const busy = jobs.some((job) => !["ready", "failed", "cancelled"].includes(job.phase));
  return {
    jobs,
    warning,
    busy,
    ready,
    open,
    setOpen,
    start(files) {
      if (!files.length || running.current) return;
      const failed = jobs.filter((job) => job.phase === "failed" && job.file);
      const prepared = [...failed, ...prepareUploads(files)];
      run(prepared.map((job, key) => ({ ...job, key })));
    },
    retry(key) {
      run(
        jobs.map((job) =>
          job.key === key
            ? { ...job, phase: "queued", error: "", stage: null, percent: null }
            : job,
        ),
      );
    },
    cancel: () => running.current?.controller?.abort(),
    clear() {
      setJobs([]);
      setWarning("");
      setOpen(false);
    },
  };
}

export function UploadButton({ label, inputLabel, disabled, onFiles, variant, className }) {
  const input = useRef(null);
  return (
    <>
      <Button
        type="button"
        variant={variant}
        className={className}
        disabled={disabled}
        aria-label={label}
        onClick={() => input.current?.click()}
      >
        <Upload size={17} />
        <span>{label}</span>
      </Button>
      <input
        hidden
        ref={input}
        type="file"
        multiple
        accept={mediaAccept}
        disabled={disabled}
        aria-label={inputLabel}
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          event.target.value = "";
          onFiles(files);
        }}
      />
    </>
  );
}

export function UploadHelp() {
  return (
    <details className="admin-media-help">
      <summary>Formats and Live Photos</summary>
      <p>
        Photos support JPEG, PNG, WebP and GIF. Video supports up to{" "}
        {videoLimits.maxVideoBytes / 1048576} MB and {videoLimits.maxVideoSeconds / 60} minutes.
        Audio supports up to {audioLimits.maxAudioBytes / 1048576} MB and{" "}
        {audioLimits.maxAudioSeconds / 60} minutes. For Live Photos, choose the original photo and
        matching MOV together, or a .livp or .zip archive.
      </p>
    </details>
  );
}

function QueueThumbnail({ job }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!job.file || job.kind !== "image") return;
    const objectUrl = URL.createObjectURL(job.file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [job.file, job.kind]);
  const src = job.asset ? mediaThumbnailUrl(job.asset) : url;
  return <span className="queue-thumb">{src ? <img src={src} alt="" /> : <File size={21} />}</span>;
}

export function UploadQueue({ upload, onReady, inline = false }) {
  const { busy, jobs, open, ready, setOpen } = upload;
  const failed = jobs.filter((job) => job.phase === "failed").length;
  const cancelled = jobs.filter((job) => job.phase === "cancelled").length;
  const remaining = jobs.length - ready.length - failed - cancelled;
  const summary = [
    ready.length && `${ready.length} ready`,
    remaining && `${remaining} in progress`,
    failed && `${failed} failed`,
    cancelled && `${cancelled} cancelled`,
  ]
    .filter(Boolean)
    .join(" · ");
  if (!jobs.length)
    return upload.warning ? (
      <p role="alert" className="media-error">
        {upload.warning}
      </p>
    ) : null;
  return (
    <section className="upload-queue" aria-label="Uploads">
      <header>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Upload size={16} /> Uploads
        </button>
        <span role="status">{summary}</span>
        {!busy && (
          <button type="button" aria-label="Dismiss uploads" onClick={upload.clear}>
            <X size={18} />
          </button>
        )}
      </header>
      {upload.warning && (
        <p role="alert" className="media-error">
          {upload.warning}
        </p>
      )}
      {open && (
        <>
          <ul>
            {jobs.map((job) => {
              const complete = job.phase === "ready";
              const retry = ["failed", "cancelled"].includes(job.phase);
              const active = !complete && !retry && job.phase !== "queued";
              const title =
                (job.phase === "processing" && phaseLabels[job.stage]) ||
                phaseLabels[job.phase] ||
                "Processing";
              return (
                <li key={job.key} data-phase={job.phase}>
                  <QueueThumbnail job={job} />
                  <div>
                    <strong>{job.name}</strong>
                    <small>{kinds[job.kind]}</small>
                    <span role={job.error ? "alert" : undefined}>
                      {job.error || title}
                      {active && job.percent != null ? " · " + job.percent + "%" : ""}
                    </span>
                  </div>
                  {active && (
                    <>
                      <button
                        type="button"
                        aria-label={"Cancel upload " + job.name}
                        onClick={upload.cancel}
                      >
                        <X size={18} />
                      </button>
                      <progress
                        aria-label={"Upload progress for " + job.name}
                        max="100"
                        value={job.percent ?? undefined}
                      />
                    </>
                  )}
                  {complete && <CircleCheck size={19} />}
                  {retry && job.file && (
                    <Button
                      type="button"
                      disabled={busy}
                      variant="outline"
                      onClick={() => upload.retry(job.key)}
                    >
                      Retry
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          {!inline && (
            <p>
              <Info size={16} /> Ready files are already in your library.
            </p>
          )}
          {onReady && ready.length > 0 && (
            <Button
              type="button"
              onClick={() => {
                onReady(ready);
                setOpen(false);
              }}
            >
              <Images size={17} /> View {ready.length} ready {ready.length === 1 ? "file" : "files"}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
