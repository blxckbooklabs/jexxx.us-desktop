import { clipboard, ipcMain } from "electron";
import { isTrustedShellSender } from "./ipc-guard.js";

ipcMain.handle("clipboard:write-text", (event, text: string) => {
  if (!isTrustedShellSender(event)) {
    return { success: false, error: "Unauthorized IPC sender" };
  }
  if (typeof text !== "string" || !text) {
    return { success: false, error: "Empty clipboard payload" };
  }
  try {
    clipboard.writeText(text);
    return { success: true };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});
