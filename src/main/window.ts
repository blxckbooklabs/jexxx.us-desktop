import { BrowserWindow, session } from "electron";
import { join } from "path";
import { is } from "@electron-toolkit/utils";
import { isTerminalInputActive } from "./terminal.js";
import { setTrustedShellWebContents } from "./ipc-guard.js";
import { openExternalSafely } from "./shell.js";

const TRUSTED_WEB_PERMISSIONS = new Set([
  "media",
  "geolocation",
  "notifications",
  "pointerLock",
  "fullscreen",
  "clipboard-sanitized-write",
]);

function isTrustedPermissionOrigin(rawUrl: string): boolean {
  if (!rawUrl) return false;
  if (rawUrl.startsWith("file://")) return true;
  if (is.dev && process.env["ELECTRON_RENDERER_URL"]) {
    try {
      if (new URL(rawUrl).origin === new URL(process.env["ELECTRON_RENDERER_URL"]).origin) {
        return true;
      }
    } catch {
      /* ignore */
    }
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const h = parsed.hostname.toLowerCase();
    return h === "jexxx.us" || h.endsWith(".jexxx.us");
  } catch {
    return false;
  }
}

export function createMainWindow(): BrowserWindow {
  const defaultSession = session.defaultSession;

  // Scope sensitive permissions strictly to first-party https://*.jexxx.us origins
  // and the local shell renderer. Never blanket-grant clipboard-read, midiSysex, or window-management.
  defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    const requestingUrl = details?.requestingUrl || wc.getURL();
    callback(
      TRUSTED_WEB_PERMISSIONS.has(permission) &&
        isTrustedPermissionOrigin(requestingUrl),
    );
  });

  defaultSession.setPermissionCheckHandler((wc, permission, requestingOrigin) => {
    const origin = requestingOrigin || wc?.getURL() || "";
    return (
      TRUSTED_WEB_PERMISSIONS.has(permission) &&
      isTrustedPermissionOrigin(origin)
    );
  });

  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: "hiddenInset",
    backgroundColor: "#0a0a0f",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });

  setTrustedShellWebContents(mainWindow.webContents);
  mainWindow.on("closed", () => {
    setTrustedShellWebContents(null);
  });

  mainWindow.webContents.on("before-input-event", (_event, input) => {
    if (input.type !== "keyDown") return;

    // Reclaim shell focus for xterm only while the CLI panel is the active input target.
    if (isTerminalInputActive() && !mainWindow.webContents.isFocused()) {
      mainWindow.webContents.focus();
    }
  });

  mainWindow.on("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    void openExternalSafely(details.url, mainWindow);
    return { action: "deny" };
  });

  // Enforce origin allowlist for guest webview navigations
  mainWindow.webContents.on("did-attach-webview", (_event, guestContents) => {
    const isAllowedGuestOrigin = (rawUrl: string) => {
      try {
        const u = new URL(rawUrl);
        const h = u.hostname.toLowerCase();
        if (is.dev && (h === "localhost" || h === "127.0.0.1")) {
          return u.protocol === "https:" || u.protocol === "http:";
        }
        if (u.protocol !== "https:") return false;
        if (is.dev && h.endsWith(".clerk.accounts.dev")) {
          return true;
        }
        return (
          h === "jexxx.us" ||
          h.endsWith(".jexxx.us") ||
          h === "accounts.google.com" ||
          h === "github.com"
        );
      } catch {
        return false;
      }
    };

    guestContents.on("will-navigate", (navEvent, navUrl) => {
      if (!isAllowedGuestOrigin(navUrl)) {
        navEvent.preventDefault();
        void openExternalSafely(navUrl, mainWindow);
      }
    });

    guestContents.setWindowOpenHandler((details) => {
      if (isAllowedGuestOrigin(details.url)) {
        return { action: "allow" };
      }
      void openExternalSafely(details.url, mainWindow);
      return { action: "deny" };
    });
  });

  // For webviews: same-origin navigations stay inside the webview.
  // External links (non-jexxx.us) open in default browser.
  // This is handled per-webview via the webview tag's own window-open handler.

  if (is.dev && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }

  return mainWindow;
}
