import { app } from "electron";
import { createMainWindow } from "./window.js";
import { initUpdater } from "./updater.js";
import { registerIpcHandlers } from "./ipc/index.js";

app.whenReady().then(() => {
  registerIpcHandlers();
  const mainWindow = createMainWindow();
  initUpdater(mainWindow);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// Import here to avoid circular dep at module load
import { BrowserWindow } from "electron";
