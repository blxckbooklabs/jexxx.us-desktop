import { app, type WebContents } from "electron";
import { isTerminalInputActive } from "./terminal.js";

let shellWebContents: WebContents | null = null;

export function setPlatformReloadShell(contents: WebContents | null): void {
  shellWebContents = contents;
}

/** Kept for zoom routing; reload shortcut reloads every platform via renderer. */
export function setActivePlatformForReload(_platformId: string): void {
  /* no-op */
}

export function registerPlatformGuestForReload(
  _platformId: string,
  _guest: WebContents,
): void {
  /* renderer reload-all path handles every mounted <webview> */
}

function sendReloadAllFallback(): void {
  if (!shellWebContents || shellWebContents.isDestroyed()) return;
  shellWebContents.send("platform-reload:shortcut", "all");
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
      sendReloadAllFallback();
    });
  });
}

export function initPlatformReload(): void {
  registerPlatformReloadShortcutCapture();
}

initPlatformReload();