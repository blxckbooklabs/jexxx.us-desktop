import { BrowserWindow, shell, session } from "electron";
import { join } from "path";
import { is } from "@electron-toolkit/utils";
import { isTerminalInputActive } from "./terminal.js";

export function createMainWindow(): BrowserWindow {
  // Allow webviews to load external URLs and set permissive CORS for
  // the .jexxx.us domain family
  const defaultSession = session.defaultSession;

  // Grant webview permission for all the things the platform sites need
  defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = [
      "media",
      "geolocation",
      "notifications",
      "midiSysex",
      "pointerLock",
      "fullscreen",
      "openExternal",
      "window-management",
      "clipboard-read",
      "clipboard-sanitized-write",
    ];
    callback(allowed.includes(permission));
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
    try {
      const parsed = new URL(details.url);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        void shell.openExternal(details.url);
      }
    } catch {
      /* ignore invalid URL */
    }
    return { action: "deny" };
  });

  // Enforce origin allowlist for guest webview navigations
  mainWindow.webContents.on("did-attach-webview", (_event, guestContents) => {
    const isAllowedGuestOrigin = (rawUrl: string) => {
      try {
        const u = new URL(rawUrl);
        if (u.protocol !== "https:" && u.protocol !== "http:") return false;
        const h = u.hostname.toLowerCase();
        return (
          h === "jexxx.us" ||
          h.endsWith(".jexxx.us") ||
          h === "onlylink.vip" ||
          h.endsWith(".onlylink.vip") ||
          h.endsWith(".clerk.accounts.dev") ||
          h === "accounts.google.com" ||
          h === "github.com" ||
          h === "localhost" ||
          h === "127.0.0.1"
        );
      } catch {
        return false;
      }
    };

    guestContents.on("will-navigate", (navEvent, navUrl) => {
      if (!isAllowedGuestOrigin(navUrl)) {
        navEvent.preventDefault();
        try {
          const parsed = new URL(navUrl);
          if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            void shell.openExternal(navUrl);
          }
        } catch {
          /* ignore */
        }
      }
    });

    guestContents.setWindowOpenHandler((details) => {
      if (isAllowedGuestOrigin(details.url)) {
        return { action: "allow" };
      }
      try {
        const parsed = new URL(details.url);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          void shell.openExternal(details.url);
        }
      } catch {
        /* ignore */
      }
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
