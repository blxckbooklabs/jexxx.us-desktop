import { ipcMain, session } from "electron";
import { SECURE_BASE_URL } from "../shared/constants.js";
import {
  clearPersistedSession,
  loadCliCredentialsFallback,
  loadPersistedSession,
  savePersistedSession,
  type PersistedAuthSession,
} from "./auth-store.js";
import { clearCliCredentials, syncCliCredentials } from "./cli-credentials-sync.js";
import { notifyPlatformAuthSync } from "./platform-auth-sync.js";
import { isTrustedShellSender } from "./ipc-guard.js";

interface DevicePollResponse {
  status: "pending" | "authorized" | "consumed" | "denied" | "expired" | "not_found";
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: string;
  userId?: string;
  email?: string;
  fullName?: string;
  imageUrl?: string | null;
  error?: string;
}

interface TokenRefreshResponse {
  accessToken: string;
  expiresAt: string;
  userId: string;
  email: string;
  fullName?: string;
  imageUrl?: string | null;
  error?: string;
}

export interface AuthSession {
  token: string;
  refreshToken?: string;
  expiresAt?: string;
  email: string;
  userId: string;
  fullName?: string;
  imageUrl?: string | null;
}

export interface PublicAuthSession {
  authenticated: true;
  email: string;
  userId: string;
  fullName?: string;
  imageUrl?: string | null;
  expiresAt?: string;
}

function toPublicSession(session: AuthSession | null): PublicAuthSession | null {
  if (!session?.token) return null;
  return {
    authenticated: true,
    email: session.email,
    userId: session.userId,
    fullName: session.fullName,
    imageUrl: session.imageUrl ?? null,
    expiresAt: session.expiresAt,
  };
}

let cachedSession: AuthSession | null = null;
let activeFlow: { codeVerifier: string } | null = null;

const REFRESH_BUFFER_MS = 5 * 60 * 1000;

export function getStoredSession(): AuthSession | null {
  return cachedSession;
}

/** Re-inject Clerk cookies from the cached shell session (before dashboard webviews load). */
export async function refreshClerkSessionCookies(): Promise<void> {
  if (!cachedSession?.token) return;
  await injectClerkCookies(cachedSession.token, cachedSession.expiresAt);
}

function tokenExpiryMs(expiresAt?: string): number | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function tokenNeedsRefresh(expiresAt?: string): boolean {
  const expiry = tokenExpiryMs(expiresAt);
  if (expiry === null) return false;
  return expiry - Date.now() < REFRESH_BUFFER_MS;
}

function tokenIsExpired(expiresAt?: string): boolean {
  const expiry = tokenExpiryMs(expiresAt);
  if (expiry === null) return false;
  return expiry <= Date.now();
}

function generateCodeVerifier(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  const bytes = crypto.getRandomValues(new Uint8Array(64));
  return Array.from(bytes).map((b) => chars[b % chars.length]).join("");
}

async function sha256Base64Url(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Authenticated platform origins that receive host-scoped Clerk session cookies. */
const CLERK_COOKIE_URLS = [
  "https://blxckbook.jexxx.us",
  "https://blxckchat.jexxx.us",
  "https://dxsh.blxckbook.jexxx.us",
  "https://nxt.jexxx.us",
  "https://dxsh.nxt.jexxx.us",
  "https://secure.jexxx.us",
  "https://tv.jexxx.us",
  "https://veil.jexxx.us",
  "https://music.jexxx.us",
  "https://bible.jexxx.us",
] as const;

/** Production Clerk reads __session; dev/sync flows also use __clerk_db_jwt and __client_uat. */
const CLERK_SESSION_COOKIE_NAMES = ["__session", "__clerk_db_jwt", "__client_uat"] as const;

const CLERK_LOGOUT_COOKIE_NAMES: readonly string[] = [
  ...CLERK_SESSION_COOKIE_NAMES,
  "__client",
  "client-uat",
  "client-preloaded-state",
];

const DEFAULT_COOKIE_TTL_MS = 60 * 60 * 1000; // 1 hour fallback when expiresAt is absent

/**
 * Inject host-scoped Clerk session cookies into the default session so authenticated
 * platform webviews (partition persist:default) are signed in without exposing the
 * JWT to public or unrelated *.jexxx.us subdomains.
 */
export async function injectClerkCookies(
  accessToken: string,
  expiresAt?: string,
): Promise<void> {
  const ses = session.defaultSession;
  const parsedExpiry = expiresAt ? new Date(expiresAt).getTime() : NaN;
  const expirationDate = Number.isFinite(parsedExpiry)
    ? Math.floor(parsedExpiry / 1000)
    : Math.floor((Date.now() + DEFAULT_COOKIE_TTL_MS) / 1000);

  const uat = Math.floor(Date.now() / 1000).toString();

  try {
    for (const url of CLERK_COOKIE_URLS) {
      for (const name of CLERK_SESSION_COOKIE_NAMES) {
        const value = name === "__client_uat" ? uat : accessToken;
        await ses.cookies.set({
          url,
          name,
          value,
          path: "/",
          secure: true,
          httpOnly: false,
          sameSite: "lax",
          expirationDate,
        });
      }
    }
  } catch (err) {
    console.error("[auth] Failed to inject Clerk cookies:", err);
  }
}

function toCachedSession(data: PersistedAuthSession): AuthSession {
  return {
    token: data.token,
    refreshToken: data.refreshToken,
    expiresAt: data.expiresAt,
    email: data.email,
    userId: data.userId,
    fullName: data.fullName,
    imageUrl: data.imageUrl ?? null,
  };
}

async function persistSession(data: PersistedAuthSession): Promise<void> {
  cachedSession = toCachedSession(data);
  const stored = {
    ...data,
    refreshedAt: data.refreshedAt ?? new Date().toISOString(),
  };
  await savePersistedSession(stored);
  await injectClerkCookies(data.token, data.expiresAt);
  if (cachedSession.refreshToken) {
    syncCliCredentials(cachedSession);
  }
  notifyPlatformAuthSync();
}

async function refreshAccessToken(refreshToken: string): Promise<PersistedAuthSession> {
  const res = await fetch(`${SECURE_BASE_URL}/api/auth/cli/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Token refresh failed: ${res.status}`);
  }

  const result = (await res.json()) as TokenRefreshResponse;
  const existing = cachedSession;

  return {
    token: result.accessToken,
    refreshToken,
    expiresAt: result.expiresAt,
    email: result.email ?? existing?.email ?? "",
    userId: result.userId ?? existing?.userId ?? "",
    fullName: result.fullName ?? existing?.fullName,
    imageUrl: result.imageUrl ?? existing?.imageUrl ?? null,
    refreshedAt: new Date().toISOString(),
  };
}

async function hydrateSession(stored: PersistedAuthSession): Promise<AuthSession | null> {
  if (!stored.token || !stored.userId || !stored.email) {
    return null;
  }

  let sessionData = stored;

  if (
    stored.refreshToken &&
    (tokenIsExpired(stored.expiresAt) || tokenNeedsRefresh(stored.expiresAt))
  ) {
    try {
      sessionData = await refreshAccessToken(stored.refreshToken);
    } catch (err) {
      console.warn("[auth] Stored session refresh failed:", err);
      await clearPersistedSession();
      cachedSession = null;
      return null;
    }
  } else if (tokenIsExpired(stored.expiresAt) && !stored.refreshToken) {
    await clearPersistedSession();
    cachedSession = null;
    return null;
  }

  await persistSession(sessionData);
  return cachedSession;
}

/** Load keychain / CLI credentials and re-inject Clerk cookies before the UI mounts. */
export async function restoreAuthSession(): Promise<AuthSession | null> {
  let stored = await loadPersistedSession();
  if (!stored) {
    stored = loadCliCredentialsFallback();
    if (stored) {
      await savePersistedSession(stored);
    }
  }

  if (!stored) {
    return null;
  }

  return hydrateSession(stored);
}

export async function startDeviceAuth(): Promise<{
  success: boolean; userCode?: string; expiresIn?: number; error?: string;
}> {
  try {
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = await sha256Base64Url(codeVerifier);
    activeFlow = { codeVerifier };

    const res = await fetch(`${SECURE_BASE_URL}/api/auth/cli/device/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codeChallenge }),
    });
    if (!res.ok) throw new Error(`Device auth start failed: ${res.status}`);
    const result = (await res.json()) as { userCode: string; expiresIn: number };
    return { success: true, ...result };
  } catch (err) {
    activeFlow = null;
    return { success: false, error: String(err) };
  }
}

export async function pollDeviceAuth(userCode: string): Promise<{
  success: boolean; status?: string; authenticated?: boolean; email?: string; userId?: string; error?: string;
}> {
  if (!activeFlow) {
    return { success: false, error: "No active auth flow — please start again" };
  }
  try {
    const res = await fetch(`${SECURE_BASE_URL}/api/auth/cli/poll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userCode, codeVerifier: activeFlow.codeVerifier }),
    });
    if (!res.ok) throw new Error(`Device auth poll failed: ${res.status}`);
    const result = (await res.json()) as DevicePollResponse;

    if (result.status === "consumed" && result.accessToken) {
      await persistSession({
        token: result.accessToken,
        refreshToken: result.refreshToken,
        expiresAt: result.expiresAt,
        email: result.email ?? "",
        userId: result.userId ?? "",
        fullName: result.fullName,
        imageUrl: result.imageUrl ?? null,
      });
      activeFlow = null;
    } else if (result.status === "expired" || result.status === "denied") {
      activeFlow = null;
    }
    return {
      success: true,
      status: result.status,
      authenticated: result.status === "consumed" && Boolean(result.accessToken),
      email: result.email,
      userId: result.userId,
    };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

ipcMain.handle("auth:device-start", async (event) => {
  if (!isTrustedShellSender(event)) {
    return { success: false, error: "Unauthorized IPC sender" };
  }
  return startDeviceAuth();
});

ipcMain.handle("auth:device-poll", async (event, userCode: string) => {
  if (!isTrustedShellSender(event)) {
    return { success: false, error: "Unauthorized IPC sender" };
  }
  return pollDeviceAuth(userCode);
});

ipcMain.handle("auth:get-session", (event) => {
  if (!isTrustedShellSender(event)) return null;
  return toPublicSession(cachedSession);
});

ipcMain.handle("auth:sync-cookies", async (event) => {
  if (!isTrustedShellSender(event)) return { success: false };
  if (!cachedSession?.token) return { success: false };
  await refreshClerkSessionCookies();
  return { success: true };
});

ipcMain.handle("auth:logout", async (event) => {
  if (!isTrustedShellSender(event)) return { success: false };
  cachedSession = null;
  activeFlow = null;
  clearCliCredentials();
  await clearPersistedSession();
  try {
    const ses = session.defaultSession;
    // Remove host-scoped cookies on every concrete authenticated origin
    for (const url of CLERK_COOKIE_URLS) {
      for (const name of CLERK_LOGOUT_COOKIE_NAMES) {
        await ses.cookies.remove(url, name).catch(() => {});
      }
    }
    // Also clean up any legacy domain-wide .jexxx.us cookies
    const cookies = await ses.cookies.get({ domain: ".jexxx.us" });
    for (const cookie of cookies) {
      if (CLERK_LOGOUT_COOKIE_NAMES.includes(cookie.name) && cookie.domain) {
        const host = cookie.domain.replace(/^\./, "");
        const path = cookie.path || "/";
        await ses.cookies.remove(`https://${host}${path}`, cookie.name).catch(() => {});
      }
    }
  } catch { /* ignore */ }
  notifyPlatformAuthSync();
  return { success: true };
});