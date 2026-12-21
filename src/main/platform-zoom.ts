import { app, ipcMain, webContents, type WebContents } from "electron";
import {
  ZOOM_DEFAULT,
  clampZoom,
  type PlatformZoomMap,
  platformIdFromGuestUrl,
} from "../shared/platform-zoom.js";
import { matchZoomShortcut } from "../shared/platform-zoom-shortcuts.js";
import { isTerminalInputActive } from "./terminal.js";
import {
  registerPlatformGuestForReload,
  setActivePlatformForReload,
} from "./platform-reload.js";
import { attachDashboardGuard } from "./platform-dashboard-guard.js";
import { isTrustedShellSender } from "./ipc-guard.js";

let shellWebContents: WebContents | null = null;
const guestByPlatform = new Map<string, WebContents>();
const zoomByPlatform = new Map<string, number>();
const lifecycleAttached = new WeakSet<WebContents>();

export function setShellWebContents(contents: WebContents | null): void {
  shellWebContents = contents;
}

function sendZoomShortcut(action: "in" | "out" | "reset"): void {
  if (!shellWebContents || shellWebContents.isDestroyed()) return;
  shellWebContents.send("platform-zoom:shortcut", action);
}

function getStoredZoom(platformId: string): number {
  return zoomByPlatform.get(platformId) ?? ZOOM_DEFAULT;
}

function setStoredZoom(platformId: string, zoom: number): number {
  const next = clampZoom(zoom);
  zoomByPlatform.set(platformId, next);
  return next;
}

function applyZoomToContents(contents: WebContents, zoom: number): void {
  if (contents.isDestroyed()) return;
  try {
    contents.setZoomFactor(zoom);
  } catch {
    /* guest not ready */
  }
}

function registerGuest(platformId: string, guest: WebContents): void {
  if (!platformId || guest.isDestroyed()) return;
  guestByPlatform.set(platformId, guest);
  registerPlatformGuestForReload(platformId, guest);
  applyZoomToContents(guest, getStoredZoom(platformId));
}

function tryRegisterGuestFromUrl(guest: WebContents): void {
  if (guest.isDestroyed()) return;
  const platformId = platformIdFromGuestUrl(guest.getURL());
  if (platformId) {
    registerGuest(platformId, guest);
  }
}

function applyGuestZoom(platformId: string): void {
  const guest = guestByPlatform.get(platformId);
  if (!guest || guest.isDestroyed()) return;
  applyZoomToContents(guest, getStoredZoom(platformId));
}

function applyAllGuestZooms(): void {
  for (const platformId of guestByPlatform.keys()) {
    applyGuestZoom(platformId);
  }
}

function attachGuestLifecycle(guest: WebContents): void {
  if (guest.isDestroyed() || lifecycleAttached.has(guest)) return;
  lifecycleAttached.add(guest);

  attachDashboardGuard(guest);

  const handleGuestNavigation = () => {
    tryRegisterGuestFromUrl(guest);
  };

  guest.on("did-finish-load", handleGuestNavigation);
  guest.on("did-navigate", handleGuestNavigation);
  guest.on("did-navigate-in-page", handleGuestNavigation);
  guest.once("destroyed", () => {
    for (const [platformId, registered] of guestByPlatform) {
      if (registered === guest) {
        guestByPlatform.delete(platformId);
      }
    }
  });

  tryRegisterGuestFromUrl(guest);
}

/** Auto-map `<webview>` guests by URL (incl. post-auth redirect origins). */
export function attachWebviewGuestAutoRegister(shell: WebContents): void {
  shell.on("did-attach-webview", (_event, guest) => {
    attachGuestLifecycle(guest);
  });
}

function registerPlatformZoomIpc(): void {
  ipcMain.on(
    "platform-zoom:register-guest",
    (event, payload: { platformId: string; webContentsId: number }) => {
      if (!isTrustedShellSender(event)) return;
      const guest = webContents.fromId(payload.webContentsId);
      if (!guest || guest.isDestroyed()) return;
      registerGuest(payload.platformId, guest);
      attachGuestLifecycle(guest);
    },
  );

  ipcMain.on("platform-zoom:set-active", (event, platformId: string) => {
    if (!isTrustedShellSender(event)) return;
    if (!platformId) return;
    setActivePlatformForReload(platformId);
    applyGuestZoom(platformId);
  });

  ipcMain.on("platform-zoom:sync-map", (event, map: PlatformZoomMap) => {
    if (!isTrustedShellSender(event)) return;
    if (!map || typeof map !== "object") return;
    for (const [platformId, zoom] of Object.entries(map)) {
      if (typeof zoom === "number" && Number.isFinite(zoom)) {
        setStoredZoom(platformId, zoom);
      }
    }
    applyAllGuestZooms();
  });
}

function registerPlatformZoomShortcutCapture(): void {
  app.on("web-contents-created", (_event, contents) => {
    contents.on("before-input-event", (event, input) => {
      if (isTerminalInputActive()) return;

      const action = matchZoomShortcut({
        type: input.type,
        meta: input.meta,
        control: input.control,
        key: input.key,
        code: input.code,
      });
      if (!action) return;

      event.preventDefault();
      sendZoomShortcut(action);
    });
  });
}

export function initPlatformZoom(): void {
  registerPlatformZoomIpc();
  registerPlatformZoomShortcutCapture();
}

initPlatformZoom();