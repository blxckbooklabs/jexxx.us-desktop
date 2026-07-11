import { autoUpdater } from "electron-updater";
import { BrowserWindow, ipcMain } from "electron";
import { is } from "@electron-toolkit/utils";

let mainWindow: BrowserWindow | null = null;

export function initUpdater(win: BrowserWindow): void {
  mainWindow = win;

  // Don't check for updates in dev mode
  if (is.dev) {
    mainWindow.webContents.send("updater:status", {
      status: "up-to-date",
      version: app.getVersion(),
    });
    return;
  }

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  autoUpdater.on("checking-for-update", () => {
    mainWindow?.webContents.send("updater:status", { status: "checking" });
  });

  autoUpdater.on("update-available", (info) => {
    mainWindow?.webContents.send("updater:status", {
      status: "available",
      version: info.version,
      releaseNotes: info.releaseNotes,
    });
  });

  autoUpdater.on("update-not-available", (info) => {
    mainWindow?.webContents.send("updater:status", {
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
    mainWindow?.webContents.send("updater:status", { status: "downloaded" });
  });

  autoUpdater.on("error", (err) => {
    mainWindow?.webContents.send("updater:status", {
      status: "error",
      error: err?.message ?? "Unknown update error",
    });
  });

  // Check on launch
  autoUpdater.checkForUpdates();

  // Check every 30 minutes
  setInterval(() => {
    autoUpdater.checkForUpdates();
  }, 30 * 60 * 1000);
}

// IPC handlers for renderer-initiated update actions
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

// Import app at module level for getVersion()
import { app } from "electron";
