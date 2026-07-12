import { app, ipcMain, webContents, type WebContents } from "electron";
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

function applyGuestZoom(platformId: string): void {
  const guest = guestByPlatform.get(platformId);
  if (!guest || guest.isDestroyed()) return;
  const zoom = getStoredZoom(platformId);
  try {
    guest.setZoomFactor(zoom);
  } catch {
    /* guest not ready */
  }
}

function applyAllGuestZooms(): void {
  for (const platformId of guestByPlatform.keys()) {
    applyGuestZoom(platformId);
  }
}

function adjustActiveZoom(action: "in" | "out" | "reset"): void {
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
  applyGuestZoom(platformId);
  notifyZoomUpdated(platformId, next);
}

function registerPlatformZoomIpc(): void {
  ipcMain.on(
    "platform-zoom:register-guest",
    (_event, payload: { platformId: string; webContentsId: number }) => {
      const guest = webContents.fromId(payload.webContentsId);
      if (!guest || guest.isDestroyed()) return;
      guestByPlatform.set(payload.platformId, guest);
      applyGuestZoom(payload.platformId);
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
      adjustActiveZoom(action);
    });
  });
}

registerPlatformZoomIpc();
registerPlatformZoomShortcutCapture();