import { autoUpdater } from "electron-updater";
import { BrowserWindow, ipcMain, app } from "electron";
import { is } from "@electron-toolkit/utils";

let mainWindow: BrowserWindow | null = null;
let currentStatus: { status: string; version?: string; error?: string; releaseNotes?: unknown } = {
  status: "checking",
  version: app.getVersion(),
};

export function initUpdater(win: BrowserWindow): void {
  mainWindow = win;

  // Don't check for updates in dev mode — just report up-to-date
  if (is.dev) {
    currentStatus = { status: "up-to-date", version: app.getVersion() };
    mainWindow.webContents.send("updater:status", currentStatus);
    return;
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on("checking-for-update", () => {
    currentStatus = { status: "checking" };
    mainWindow?.webContents.send("updater:status", currentStatus);
  });

  autoUpdater.on("update-available", (info) => {
    currentStatus = {
      status: "available",
      version: info.version,
      releaseNotes: info.releaseNotes,
    };
    mainWindow?.webContents.send("updater:status", currentStatus);
  });

  autoUpdater.on("update-not-available", (info) => {
    currentStatus = {
      status: "up-to-date",
      version: info?.version ?? app.getVersion(),
    };
    mainWindow?.webContents.send("updater:status", currentStatus);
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
    currentStatus = { status: "downloaded" };
    mainWindow?.webContents.send("updater:status", currentStatus);
  });

  autoUpdater.on("error", (err) => {
    currentStatus = {
      status: "error",
      error: err?.message ?? "Unknown update error",
    };
    mainWindow?.webContents.send("updater:status", currentStatus);
  });

  // Check on launch
  autoUpdater.checkForUpdates();

  // Check every 30 minutes
  setInterval(() => {
    autoUpdater.checkForUpdates();
  }, 30 * 60 * 1000);
}

// Renderer can request current status on mount (fixes race condition where
// the status is sent before the renderer's IPC listener is registered)
ipcMain.handle("updater:get-status", () => {
  return currentStatus;
});

ipcMain.handle("updater:download", async () => {
  try {
    await autoUpdater.downloadUpdate();
    return { success: true };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});

ipcMain.handle("updater:install", () => {
  autoUpdater.quitAndInstall();
});

ipcMain.handle("updater:check", async () => {
  try {
    const result = await autoUpdater.checkForUpdates();
    return { success: true, updateInfo: result?.updateInfo };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});
