import type { WebContents } from "electron";
import { platformIdFromGuestUrl } from "../shared/platform-zoom.js";
import { getStoredSession, refreshClerkSessionCookies } from "./auth.js";

const DASHBOARD_BY_PLATFORM: Record<string, string> = {
  blxckbook: "https://dxsh.blxckbook.jexxx.us",
  nxt: "https://dxsh.nxt.jexxx.us",
};

function isStrayDashboardUrl(platformId: string, url: string): boolean {
  if (platformId === "blxckbook") {
    return /^https:\/\/blxckbook\.jexxx\.us/i.test(url);
  }
  if (platformId === "nxt") {
    return /^https:\/\/nxt\.jexxx\.us/i.test(url) && !url.includes("dxsh.nxt");
  }
  return false;
}

function dashboardRedirectTarget(url: string): string | null {
  if (!getStoredSession()?.token) return null;

  const platformId = platformIdFromGuestUrl(url);
  if (!platformId) return null;

  if (!isStrayDashboardUrl(platformId, url)) return null;
  return DASHBOARD_BY_PLATFORM[platformId] ?? null;
}

async function redirectToDashboard(guest: WebContents, target: string): Promise<void> {
  if (guest.isDestroyed()) return;
  if (guest.getURL() === target) return;

  await refreshClerkSessionCookies();
  try {
    await guest.loadURL(target);
  } catch {
    /* navigation in flight */
  }
}

/** Keep BLXCKBOOK / NXT dashboard guests on dxsh.* when the shell session is active. */
export function attachDashboardGuard(guest: WebContents): void {
  const handleUrl = (url: string) => {
    const target = dashboardRedirectTarget(url);
    if (!target) return;
    void redirectToDashboard(guest, target);
  };

  guest.on("will-navigate", (event, url) => {
    const target = dashboardRedirectTarget(url);
    if (!target) return;
    event.preventDefault();
    void redirectToDashboard(guest, target);
  });

  guest.on("did-navigate", (_event, url) => {
    handleUrl(url);
  });

  guest.on("did-navigate-in-page", (_event, url) => {
    handleUrl(url);
  });
}