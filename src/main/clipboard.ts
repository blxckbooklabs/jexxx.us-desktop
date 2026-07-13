import { clipboard, ipcMain } from "electron";

ipcMain.handle("clipboard:write-text", (_event, text: string) => {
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