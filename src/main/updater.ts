import { autoUpdater } from "electron-updater";
import { BrowserWindow, ipcMain, app } from "electron";
import { is } from "@electron-toolkit/utils";
import { isTrustedShellSender } from "./ipc-guard.js";

const GITHUB_OWNER = "blxckbooklabs";
const GITHUB_REPO = "jexxx.us-desktop";

type UpdaterStatus =
  | "checking"
  | "up-to-date"
  | "available"
  | "downloaded"
  | "error";

interface StatusPayload {
  status: UpdaterStatus;
  version?: string;
  error?: string;
  releaseNotes?: unknown;
}

let mainWindow: BrowserWindow | null = null;
let currentStatus: StatusPayload = {
  status: "checking",
  version: app.getVersion(),
};

function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, "")
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function sendStatus(status: StatusPayload): void {
  currentStatus = status;
  mainWindow?.webContents.send("updater:status", status);
}

/** Fallback when electron-updater errors — compare installed vs GitHub latest tag. */
async function resolveStatusFromGitHub(): Promise<StatusPayload | null> {
  const installed = app.getVersion();
  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "JEXXXUS-Desktop-Updater",
        },
      },
    );
    if (!res.ok) return null;

    const data = (await res.json()) as { tag_name?: string };
    const latest = (data.tag_name ?? "").replace(/^v/i, "");
    if (!latest) return null;

    if (compareSemver(installed, latest) < 0) {
      return { status: "available", version: latest };
    }
    return { status: "up-to-date", version: installed };
  } catch {
    return null;
  }
}

async function handleUpdaterError(err: Error): Promise<void> {
  console.error("[updater] autoUpdater error:", err);
  const fallback = await resolveStatusFromGitHub();
  if (fallback) {
    sendStatus(fallback);
    return;
  }
  sendStatus({
    status: "error",
    version: app.getVersion(),
    error: err?.message || "Unable to check for updates",
  });
}

export function initUpdater(win: BrowserWindow): void {
  mainWindow = win;

  if (is.dev) {
    sendStatus({ status: "up-to-date", version: app.getVersion() });
    return;
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on("checking-for-update", () => {
    sendStatus({ status: "checking" });
  });

  autoUpdater.on("update-available", (info) => {
    sendStatus({
      status: "available",
      version: info.version,
      releaseNotes: info.releaseNotes,
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    sendStatus({
      status: "up-to-date",
      version: info?.version ?? app.getVersion(),
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    mainWindow?.webContents.send("updater:progress", {
      percent: progress.percent,
      transferred: progress.transferred,
      total: progress.total,
      bytesPerSecond: progress.bytesPerSecond,
    });
  });

  autoUpdater.on("update-downloaded", () => {
    sendStatus({ status: "downloaded" });
  });

  autoUpdater.on("error", (err) => {
    void handleUpdaterError(err);
  });

  autoUpdater.checkForUpdates();

  setInterval(() => {
    autoUpdater.checkForUpdates();
  }, 30 * 60 * 1000);
}

ipcMain.handle("updater:get-status", (event) => {
  if (!isTrustedShellSender(event)) return null;
  return currentStatus;
});

ipcMain.handle("updater:download", async (event) => {
  if (!isTrustedShellSender(event)) {
    return { success: false, error: "Unauthorized IPC sender" };
  }
  if (is.dev) {
    // In dev, simulate download success to verify UI progress
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      await new Promise(resolve => setTimeout(resolve, 300));
      mainWindow?.webContents.send("updater:progress", {
        percent: (i / steps) * 100,
        transferred: i * 1000000,
        total: steps * 1000000,
        bytesPerSecond: 3000000,
      });
    }
    sendStatus({ status: "downloaded" });
    return { success: true };
  }

  try {
    await autoUpdater.downloadUpdate();
    return { success: true };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});

ipcMain.handle("updater:install", (event) => {
  if (!isTrustedShellSender(event)) return;
  autoUpdater.quitAndInstall();
});

ipcMain.handle("updater:check", async (event) => {
  if (!isTrustedShellSender(event)) {
    return { success: false, error: "Unauthorized IPC sender" };
  }
  try {
    const result = await autoUpdater.checkForUpdates();
    return { success: true, updateInfo: result?.updateInfo };
  } catch (err) {
    console.error("[updater] Manual update check failed:", err);
    const fallback = await resolveStatusFromGitHub();
    if (fallback) {
      sendStatus(fallback);
      return { success: true, updateInfo: { version: fallback.version } };
    }
    const message = err instanceof Error ? err.message : String(err);
    sendStatus({
      status: "error",
      version: app.getVersion(),
      error: message || "Unable to check for updates",
    });
    return { success: false, error: message || "Unable to check for updates" };
  }
});