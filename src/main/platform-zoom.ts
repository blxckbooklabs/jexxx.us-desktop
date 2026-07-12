import { app, ipcMain, webContents, type WebContents } from "electron";
import { PLATFORMS } from "../shared/constants.js";
import {
  ZOOM_DEFAULT,
  ZOOM_STEP,
  clampZoom,
  type PlatformZoomMap,
} from "../shared/platform-zoom.js";
import { matchZoomShortcut } from "../shared/platform-zoom-shortcuts.js";
import { isTerminalInputActive } from "./terminal.js";

let shellWebContents: WebContents | null = null;
let activePlatformId = "blxckbook";
const guestByPlatform = new Map<string, WebContents>();
const zoomByPlatform = new Map<string, number>();

export function setShellWebContents(contents: WebContents | null): void {
  shellWebContents = contents;
}

function notifyZoomUpdated(platformId: string, zoom: number): void {
  if (!shellWebContents || shellWebContents.isDestroyed()) return;
  shellWebContents.send("platform-zoom:updated", { platformId, zoom });
}

function getStoredZoom(platformId: string): number {
  return zoomByPlatform.get(platformId) ?? ZOOM_DEFAULT;
}

function setStoredZoom(platformId: string, zoom: number): number {
  const next = clampZoom(zoom);
  zoomByPlatform.set(platformId, next);
  return next;
}

function platformIdFromGuestUrl(url: string): string | null {
  if (!url || url === "about:blank") return null;

  try {
    const guestUrl = new URL(url);
    for (const platform of PLATFORMS) {
      const platformUrl = new URL(platform.url);
      if (guestUrl.origin === platformUrl.origin) {
        return platform.id;
      }
      if (url.startsWith(platform.url)) {
        return platform.id;
      }
    }
  } catch {
    return null;
  }

  return null;
}

function registerGuest(platformId: string, guest: WebContents): void {
  if (!platformId || guest.isDestroyed()) return;
  guestByPlatform.set(platformId, guest);
  applyGuestZoom(platformId);
}

function tryRegisterGuestFromUrl(guest: WebContents): void {
  if (guest.isDestroyed()) return;
  const platformId = platformIdFromGuestUrl(guest.getURL());
  if (platformId) {
    registerGuest(platformId, guest);
  }
}

const lifecycleAttached = new WeakSet<WebContents>();

function applyZoomToContents(contents: WebContents, zoom: number): void {
  if (contents.isDestroyed()) return;
  try {
    contents.setZoomFactor(zoom);
  } catch {
    /* guest not ready */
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

function adjustActiveZoom(
  action: "in" | "out" | "reset",
  source?: WebContents,
): void {
  const platformId = activePlatformId;
  const current = getStoredZoom(platformId);
  let next = current;
  if (action === "in") {
    next = setStoredZoom(platformId, current + ZOOM_STEP);
  } else if (action === "out") {
    next = setStoredZoom(platformId, current - ZOOM_STEP);
  } else {
    next = setStoredZoom(platformId, ZOOM_DEFAULT);
  }

  let registered = guestByPlatform.get(platformId);
  if (
    source &&
    !source.isDestroyed() &&
    (!registered || registered.isDestroyed())
  ) {
    const fromUrl = platformIdFromGuestUrl(source.getURL());
    if (fromUrl === platformId) {
      registerGuest(platformId, source);
      registered = source;
    }
  }

  applyGuestZoom(platformId);

  if (source && !source.isDestroyed() && registered === source) {
    applyZoomToContents(source, next);
  }

  notifyZoomUpdated(platformId, next);
}

function attachGuestLifecycle(guest: WebContents): void {
  if (guest.isDestroyed() || lifecycleAttached.has(guest)) return;
  lifecycleAttached.add(guest);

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

/** Auto-map `<webview>` guests by URL so zoom survives src changes and races. */
export function attachWebviewGuestAutoRegister(shell: WebContents): void {
  shell.on("did-attach-webview", (_event, guest) => {
    attachGuestLifecycle(guest);
  });
}

function registerPlatformZoomIpc(): void {
  ipcMain.on(
    "platform-zoom:register-guest",
    (_event, payload: { platformId: string; webContentsId: number }) => {
      const guest = webContents.fromId(payload.webContentsId);
      if (!guest || guest.isDestroyed()) return;
      registerGuest(payload.platformId, guest);
      attachGuestLifecycle(guest);
    },
  );

  ipcMain.on("platform-zoom:set-active", (_event, platformId: string) => {
    if (!platformId) return;
    activePlatformId = platformId;
    applyGuestZoom(platformId);
  });

  ipcMain.on("platform-zoom:sync-map", (_event, map: PlatformZoomMap) => {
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
      adjustActiveZoom(action, contents);
    });
  });
}

registerPlatformZoomIpc();
registerPlatformZoomShortcutCapture();