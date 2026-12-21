import type { IpcMainEvent, IpcMainInvokeEvent, WebContents } from "electron";

let trustedShellWebContents: WebContents | null = null;

export function setTrustedShellWebContents(wc: WebContents | null): void {
  trustedShellWebContents = wc;
}

export function getTrustedShellWebContents(): WebContents | null {
  if (!trustedShellWebContents || trustedShellWebContents.isDestroyed()) {
    return null;
  }
  return trustedShellWebContents;
}

export function isTrustedShellSender(
  event: IpcMainEvent | IpcMainInvokeEvent,
): boolean {
  const trusted = getTrustedShellWebContents();
  if (!trusted) return false;
  return event.sender === trusted;
}
