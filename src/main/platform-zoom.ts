import { app, type WebContents } from "electron";
import { matchZoomShortcut } from "../shared/platform-zoom-shortcuts.js";
import { isTerminalInputActive } from "./terminal.js";

let shellWebContents: WebContents | null = null;

export function setShellWebContents(contents: WebContents | null): void {
  shellWebContents = contents;
}

function sendZoomShortcut(action: "in" | "out" | "reset"): void {
  if (!shellWebContents || shellWebContents.isDestroyed()) return;
  shellWebContents.send("platform-zoom:shortcut", action);
}

export function initPlatformZoomShortcuts(): void {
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