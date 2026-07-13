import { app, type WebContents } from "electron";
import { isTerminalInputActive } from "./terminal.js";

let shellWebContents: WebContents | null = null;
let activePlatformId: string | null = null;
const guestByPlatform = new Map<string, WebContents>();

export function setPlatformReloadShell(contents: WebContents | null): void {
  shellWebContents = contents;
}

export function setActivePlatformForReload(platformId: string): void {
  activePlatformId = platformId || null;
}

export function registerPlatformGuestForReload(
  platformId: string,
  guest: WebContents,
): void {
  if (!platformId || guest.isDestroyed()) return;
  guestByPlatform.set(platformId, guest);
  guest.once("destroyed", () => {
    if (guestByPlatform.get(platformId) === guest) {
      guestByPlatform.delete(platformId);
    }
  });
}

function sendReloadFallback(platformId: string): void {
  if (!shellWebContents || shellWebContents.isDestroyed()) return;
  shellWebContents.send("platform-reload:shortcut", platformId);
}

function reloadActiveGuest(): void {
  const platformId = activePlatformId;
  if (!platformId) return;

  const guest = guestByPlatform.get(platformId);
  if (guest && !guest.isDestroyed()) {
    try {
      guest.reload();
      return;
    } catch {
      /* fall through to renderer */
    }
  }

  sendReloadFallback(platformId);
}

function isReloadShortcut(input: {
  type: string;
  meta?: boolean;
  control?: boolean;
  key?: string;
}): boolean {
  return (
    input.type === "keyDown" &&
    Boolean(input.meta || input.control) &&
    input.key?.toLowerCase() === "r"
  );
}

function registerPlatformReloadShortcutCapture(): void {
  app.on("web-contents-created", (_event, contents) => {
    contents.on("before-input-event", (event, input) => {
      if (isTerminalInputActive()) return;
      if (!isReloadShortcut(input)) return;

      event.preventDefault();
      reloadActiveGuest();
    });
  });
}

export function initPlatformReload(): void {
  registerPlatformReloadShortcutCapture();
}

initPlatformReload();