import { BrowserWindow, dialog, ipcMain, shell } from "electron";
import { is } from "@electron-toolkit/utils";
import { isTrustedShellSender } from "./ipc-guard.js";

const AUTO_ALLOWED_EXTERNAL_HOSTS = new Set([
  "jexxx.us",
  "accounts.google.com",
  "github.com",
  "nodejs.org",
]);

function isAutoAllowedExternalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (AUTO_ALLOWED_EXTERNAL_HOSTS.has(h) || h.endsWith(".jexxx.us")) {
    return true;
  }
  if (is.dev && (h === "localhost" || h === "127.0.0.1")) {
    return true;
  }
  return false;
}

/**
 * Safely open an external URL in the OS default browser.
 * - Only allows https: (and http: for localhost in dev).
 * - Auto-opens allowlisted JEXXXUS/OAuth hosts without friction.
 * - Prompts for explicit user confirmation on any other external host to prevent
 *   silent phishing pops from compromised guest webviews.
 */
export async function openExternalSafely(
  rawUrl: string,
  parentWindow?: BrowserWindow | null,
): Promise<{ success: boolean; error?: string }> {
  if (typeof rawUrl !== "string") {
    return { success: false, error: "Invalid URL" };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { success: false, error: "Invalid URL" };
  }

  const isLocalDevHttp =
    is.dev &&
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");

  if (parsed.protocol !== "https:" && !isLocalDevHttp) {
    return { success: false, error: "Disallowed URL scheme" };
  }

  if (!isAutoAllowedExternalHost(parsed.hostname)) {
    const win =
      parentWindow && !parentWindow.isDestroyed()
        ? parentWindow
        : BrowserWindow.getFocusedWindow() ?? undefined;
    const promptOptions: Electron.MessageBoxOptions = {
      type: "question",
      buttons: ["Cancel", "Open in Browser"],
      defaultId: 0,
      cancelId: 0,
      title: "Open External Link",
      message: `Open ${parsed.hostname} in your default browser?`,
      detail: parsed.toString(),
    };
    const { response } = win
      ? await dialog.showMessageBox(win, promptOptions)
      : await dialog.showMessageBox(promptOptions);

    if (response !== 1) {
      return { success: false, error: "Cancelled by user" };
    }
  }

  try {
    await shell.openExternal(parsed.toString());
    return { success: true };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

ipcMain.handle("shell:open-external", async (event, url: string) => {
  if (!isTrustedShellSender(event)) {
    return { success: false, error: "Unauthorized IPC sender" };
  }
  return openExternalSafely(url, BrowserWindow.fromWebContents(event.sender));
});
