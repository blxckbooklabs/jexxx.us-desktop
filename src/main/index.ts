import { app, BrowserWindow } from "electron";
import { createMainWindow } from "./window.js";
import { initUpdater } from "./updater.js";
import { registerIpcHandlers } from "./ipc/index.js";
import { setTerminalWindow } from "./terminal.js";
import { initThemeMonitoring } from "./theme.js";

app.whenReady().then(() => {
  registerIpcHandlers();
  const mainWindow = createMainWindow();
  setTerminalWindow(mainWindow);
  initUpdater(mainWindow);
  initThemeMonitoring(mainWindow);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      const win = createMainWindow();
      setTerminalWindow(win);
      initUpdater(win);
      initThemeMonitoring(win);
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
