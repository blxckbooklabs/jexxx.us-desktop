import { app, BrowserWindow, globalShortcut } from "electron";
import { createMainWindow } from "./window.js";
import { initUpdater } from "./updater.js";
import { registerIpcHandlers } from "./ipc/index.js";
import { restoreAuthSession } from "./auth.js";
import { clearTerminalWindow, setTerminalWindow } from "./terminal.js";
import { initThemeMonitoring } from "./theme.js";
import {
  attachWebviewGuestAutoRegister,
  setShellWebContents,
} from "./platform-zoom.js";
import { setPlatformReloadShell } from "./platform-reload.js";
import {
  initPlatformAuthSync,
  setPlatformAuthSyncWindow,
} from "./platform-auth-sync.js";

import { PLATFORMS } from "../shared/constants.js";

const DEEP_LINK_PROTOCOL = "jexxxus";
const ALLOWED_DEEP_LINK_HOSTS = new Set(PLATFORMS.map((p) => p.id));
let primaryWindow: BrowserWindow | null = null;

function focusMainWindow(): void {
  const win = primaryWindow;
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.show();
  win.focus();
}

function isAllowedDeepLink(rawUrl: string): boolean {
  if (typeof rawUrl !== "string") return false;
  if (!new RegExp(`^${DEEP_LINK_PROTOCOL}://`, "i").test(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== `${DEEP_LINK_PROTOCOL}:`) return false;
    const host = parsed.hostname.toLowerCase();
    return host === "" || ALLOWED_DEEP_LINK_HOSTS.has(host);
  } catch {
    return false;
  }
}

function handleDeepLink(rawUrl: string): void {
  if (!isAllowedDeepLink(rawUrl)) return;
  focusMainWindow();
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient(DEEP_LINK_PROTOCOL, process.execPath, [
      process.argv[1],
    ]);
  } else {
    app.setAsDefaultProtocolClient(DEEP_LINK_PROTOCOL);
  }

  app.on("second-instance", (_event, argv) => {
    focusMainWindow();
    const deepUrl = argv.find((a) => isAllowedDeepLink(a));
    if (deepUrl) handleDeepLink(deepUrl);
  });

  app.on("open-url", (event, url) => {
    event.preventDefault();
    handleDeepLink(url);
  });
}

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return;
  registerIpcHandlers();
  try {
    await restoreAuthSession();
  } catch (err) {
    console.error("[auth] Session restore failed — continuing to login:", err);
  }
  const bindMainWindow = (win: BrowserWindow) => {
    primaryWindow = win;
    setShellWebContents(win.webContents);
    setPlatformReloadShell(win.webContents);
    setPlatformAuthSyncWindow(win);
    attachWebviewGuestAutoRegister(win.webContents);
    setTerminalWindow(win);
    initUpdater(win);
    void initPlatformAuthSync(win);
    initThemeMonitoring(win);
    win.on("closed", () => {
      if (primaryWindow === win) primaryWindow = null;
      clearTerminalWindow();
    });
  };

  bindMainWindow(createMainWindow());

  try {
    globalShortcut.register("CommandOrControl+Shift+J", () => {
      const win = primaryWindow;
      if (!win || win.isDestroyed()) {
        bindMainWindow(createMainWindow());
        return;
      }
      if (win.isVisible() && win.isFocused()) {
        win.hide();
      } else {
        focusMainWindow();
      }
    });
  } catch {
    /* ignore globalShortcut registration conflict */
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      bindMainWindow(createMainWindow());
    } else {
      focusMainWindow();
    }
  });
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
