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

  // Zoom shortcuts: Cmd+, Cmd-., Cmd+0 for accessibility
  mainWindow.webContents.on("before-input-event", (_event, input) => {
    if (input.type !== "keyDown") return;

    // Reclaim shell focus for xterm only while the CLI panel is the active input target.
    if (isTerminalInputActive() && !mainWindow.webContents.isFocused()) {
      mainWindow.webContents.focus();
    }

    // Per-platform zoom is handled in the renderer on the active <webview>.
  });

  mainWindow.on("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    // Same-origin links (jexxx.us subdomains) open in external browser
    // only if they're truly external (not a webview-internal navigation)
    shell.openExternal(details.url);
    return { action: "deny" };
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
