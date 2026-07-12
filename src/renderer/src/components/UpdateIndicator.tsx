import { useState, useEffect } from "react";

type UpdateStatus =
  | "checking"
  | "up-to-date"
  | "available"
  | "downloading"
  | "downloaded"
  | "error";

interface StatusData {
  status: UpdateStatus;
  version?: string;
  error?: string;
}

interface ProgressData {
  percent: number;
  transferred: number;
  total: number;
}

export default function UpdateIndicator() {
  const [status, setStatus] = useState<UpdateStatus>("checking");
  const [version, setVersion] = useState<string>("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    // Request current status on mount (fixes race condition where main
    // process sends status before renderer's IPC listener is registered)
    window.jexxxus.updater.getStatus().then((data) => {
      if (data) {
        setStatus(data.status as UpdateStatus);
        if (data.version) setVersion(data.version);
        if (data.error) setError(data.error);
      }
    });

    window.jexxxus.updater.onStatus((data: unknown) => {
      const d = data as StatusData;
      setStatus(d.status);
      if (d.version) setVersion(d.version);
      if (d.error) setError(d.error);
    });

    window.jexxxus.updater.onProgress((data: unknown) => {
      const d = data as ProgressData;
      setProgress(d.percent);
    });
  }, []);

  const handleUpdate = async () => {
    if (status === "available") {
      setStatus("downloading");
      setProgress(0);
      await window.jexxxus.updater.download();
    } else if (status === "downloaded") {
      window.jexxxus.updater.install();
    }
  };

  if (status === "checking") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-white/40">
        <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <span>Checking…</span>
      </div>
    );
  }

  if (status === "up-to-date") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-green-400/80">
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span>Up to date</span>
      </div>
    );
  }

  if (status === "available") {
    return (
      <button
        onClick={handleUpdate}
        className="flex items-center gap-1.5 rounded-full bg-jexxxus-pink/15 px-3 py-1 text-xs text-jexxxus-pink transition-all hover:bg-jexxxus-pink/25"
      >
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        <span>Update now{version ? ` · v${version}` : ""}</span>
      </button>
    );
  }

  if (status === "downloading") {
    return (
      <div className="flex items-center gap-2 text-xs text-white/60">
        <div className="relative h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
          <div
            className="absolute left-0 top-0 h-full rounded-full bg-jexxxus-pink transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span>{Math.round(progress)}%</span>
      </div>
    );
  }

  if (status === "downloaded") {
    return (
      <button
        onClick={handleUpdate}
        className="flex items-center gap-1.5 rounded-full bg-green-500/15 px-3 py-1 text-xs text-green-400 transition-all hover:bg-green-500/25"
      >
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="23 4 23 10 17 10" />
          <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
        </svg>
        <span>Restart to update</span>
      </button>
    );
  }

  if (status === "error") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-red-400/80" title={error}>
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <span>Update failed</span>
      </div>
    );
  }

  return null;
}
