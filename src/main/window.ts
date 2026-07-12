import { BrowserWindow, shell, session } from "electron";
import { join } from "path";
import { is } from "@electron-toolkit/utils";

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

  mainWindow.on("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: "deny" };
  });

  if (is.dev && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(join(__dirname, "../renderer/index.html"));
  }

  return mainWindow;
}
