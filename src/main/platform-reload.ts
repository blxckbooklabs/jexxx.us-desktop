import { app, type WebContents } from "electron";
import { isTerminalInputActive } from "./terminal.js";

let shellWebContents: WebContents | null = null;
const guestByPlatform = new Map<string, WebContents>();

export function setPlatformReloadShell(contents: WebContents | null): void {
  shellWebContents = contents;
}

/** Kept for zoom routing; reload shortcut no longer scopes to active platform. */
export function setActivePlatformForReload(_platformId: string): void {
  /* no-op — Cmd/Ctrl+R reloads every platform guest */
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

function sendReloadAllFallback(): void {
  if (!shellWebContents || shellWebContents.isDestroyed()) return;
  shellWebContents.send("platform-reload:shortcut", "all");
}

function reloadAllGuests(): void {
  for (const guest of guestByPlatform.values()) {
    if (guest.isDestroyed()) continue;
    try {
      guest.reload();
    } catch {
      /* fall through to renderer */
    }
  }

  sendReloadAllFallback();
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
      reloadAllGuests();
    });
  });
}

export function initPlatformReload(): void {
  registerPlatformReloadShortcutCapture();
}

initPlatformReload();