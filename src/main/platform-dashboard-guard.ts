import type { WebContents } from "electron";
import { platformIdFromGuestUrl } from "../shared/platform-zoom.js";
import { getStoredSession, refreshClerkSessionCookies } from "./auth.js";

const DASHBOARD_BY_PLATFORM: Record<string, string> = {
  blxckbook: "https://dxsh.blxckbook.jexxx.us",
  nxt: "https://dxsh.nxt.jexxx.us",
};

const LANDING_BY_PLATFORM: Record<string, string> = {
  blxckbook: "https://blxckbook.jexxx.us",
  nxt: "https://nxt.jexxx.us",
};

function parseHttpsUrl(url: string): URL | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

function isStrayDashboardUrl(platformId: string, url: string): boolean {
  const parsed = parseHttpsUrl(url);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  if (platformId === "blxckbook") {
    // If the URL contains ?auth=, it's not a stray dashboard route: let the landing/auth modal mount.
    if (parsed.searchParams.has("auth")) {
      return false;
    }
    return host === "blxckbook.jexxx.us";
  }
  if (platformId === "nxt") {
    return host === "nxt.jexxx.us";
  }
  return false;
}

function isDashboardUrl(platformId: string, url: string): boolean {
  const parsed = parseHttpsUrl(url);
  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase();
  if (platformId === "blxckbook") {
    return host === "dxsh.blxckbook.jexxx.us";
  }
  if (platformId === "nxt") {
    return host === "dxsh.nxt.jexxx.us";
  }
  return false;
}

function getRedirectTarget(url: string): string | null {
  const platformId = platformIdFromGuestUrl(url);
  if (!platformId) return null;

  const isAuthenticated = !!getStoredSession()?.token;

  if (isAuthenticated) {
    // Authenticated: Route stray landing pages to the dashboard.
    if (isStrayDashboardUrl(platformId, url)) {
      return DASHBOARD_BY_PLATFORM[platformId] ?? null;
    }
  } else {
    // Unauthenticated: Route dashboard pages to the public landing pages.
    // If the landing page already contains auth query parameters (e.g. ?auth=sign-in), do not redirect it.
    if (isDashboardUrl(platformId, url)) {
      if (url.includes("?auth=") || url.includes("&auth=")) {
        return null;
      }
      return LANDING_BY_PLATFORM[platformId] ?? null;
    }
  }
  return null;
}

async function redirectToTarget(guest: WebContents, target: string): Promise<void> {
  if (guest.isDestroyed()) return;
  if (guest.getURL() === target) return;

  if (getStoredSession()?.token) {
    await refreshClerkSessionCookies();
  }
  try {
    await guest.loadURL(target);
  } catch {
    /* navigation in flight */
  }
}

/** Keep BLXCKBOOK / NXT dashboard guests synced with app auth state. */
export function attachDashboardGuard(guest: WebContents): void {
  const handleUrl = (url: string) => {
    const target = getRedirectTarget(url);
    if (!target) return;
    void redirectToTarget(guest, target);
  };

  guest.on("will-navigate", (event, url) => {
    const target = getRedirectTarget(url);
    if (!target) return;
    event.preventDefault();
    void redirectToTarget(guest, target);
  });

  guest.on("did-navigate", (_event, url) => {
    handleUrl(url);
  });

  guest.on("did-navigate-in-page", (_event, url) => {
    handleUrl(url);
  });
}