// IPC handlers are registered in their own modules via ipcMain.handle().
// This file just imports them to ensure they're all loaded.
import "../updater.js";
import "../auth.js";
import "../terminal.js";
import "../shell.js";
import "../clipboard.js";

export function registerIpcHandlers(): void {
  // All handlers are registered at module load time above.
  // This function exists so the main process explicitly imports
  // all IPC modules in a known order before the window is created.
}
