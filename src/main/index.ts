import { app, BrowserWindow } from "electron";
import { createMainWindow } from "./window.js";
import { initUpdater } from "./updater.js";
import { registerIpcHandlers } from "./ipc/index.js";
import { restoreAuthSession } from "./auth.js";
import { clearTerminalWindow, setTerminalWindow } from "./terminal.js";
import { initThemeMonitoring } from "./theme.js";
import {
  attachWebviewGuestAutoRegister,
  setShellWebContents,
} from "./platform-zoom.js";
import { setPlatformReloadShell } from "./platform-reload.js";
import {
  initPlatformAuthSync,
  setPlatformAuthSyncWindow,
} from "./platform-auth-sync.js";

app.whenReady().then(async () => {
  registerIpcHandlers();
  try {
    await restoreAuthSession();
  } catch (err) {
    console.error("[auth] Session restore failed — continuing to login:", err);
  }
  const bindMainWindow = (win: BrowserWindow) => {
    setShellWebContents(win.webContents);
    setPlatformReloadShell(win.webContents);
    setPlatformAuthSyncWindow(win);
    attachWebviewGuestAutoRegister(win.webContents);
    setTerminalWindow(win);
    initUpdater(win);
    void initPlatformAuthSync(win);
    initThemeMonitoring(win);
    win.on("closed", () => {
      clearTerminalWindow();
    });
  };

  bindMainWindow(createMainWindow());

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      bindMainWindow(createMainWindow());
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
