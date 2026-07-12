import { ipcMain, shell } from "electron";

ipcMain.handle("shell:open-external", async (_event, url: string) => {
  if (typeof url !== "string" || !/^https?:\/\//.test(url)) {
    return { success: false, error: "Invalid URL" };
  }
  try {
    await shell.openExternal(url);
    return { success: true };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});