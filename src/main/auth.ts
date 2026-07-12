import { ipcMain, session } from "electron";
import { SECURE_BASE_URL } from "../shared/constants.js";

interface DevicePollResponse {
  status: "pending" | "authorized" | "consumed" | "denied" | "expired" | "not_found";
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: string;
  userId?: string;
  email?: string;
  fullName?: string;
  error?: string;
}

let cachedSession: {
  token: string;
  refreshToken?: string;
  expiresAt?: string;
  email: string;
  userId: string;
  fullName?: string;
} | null = null;

let activeFlow: { codeVerifier: string } | null = null;

export function getStoredSession() {
  return cachedSession;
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

/** Platform origins that must receive Clerk session cookies in the shared session. */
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
  "https://law.jexxx.us",
  "https://docs.jexxx.us",
] as const;

/** Production Clerk reads __session; dev/sync flows also use __clerk_db_jwt. */
const CLERK_SESSION_COOKIE_NAMES = ["__session", "__clerk_db_jwt"] as const;

/**
 * Inject Clerk session cookies into the default session so all webviews
 * (partition persist:default) are authenticated on .jexxx.us domains.
 */
async function injectClerkCookies(accessToken: string, expiresAt?: string): Promise<void> {
  const ses = session.defaultSession;
  const expirationDate = expiresAt
    ? Math.floor(new Date(expiresAt).getTime() / 1000)
    : Math.floor((Date.now() + 365 * 24 * 60 * 60 * 1000) / 1000);

  try {
    for (const url of CLERK_COOKIE_URLS) {
      for (const name of CLERK_SESSION_COOKIE_NAMES) {
        await ses.cookies.set({
          url,
          name,
          value: accessToken,
          domain: ".jexxx.us",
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
  success: boolean; status?: string; token?: string; email?: string; userId?: string; error?: string;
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

    // Poll endpoint always returns "consumed" (with tokens) once browser consent completes.
    if (result.status === "consumed" && result.accessToken) {
      cachedSession = {
        token: result.accessToken,
        refreshToken: result.refreshToken,
        expiresAt: result.expiresAt,
        email: result.email ?? "",
        userId: result.userId ?? "",
        fullName: result.fullName,
      };
      await injectClerkCookies(result.accessToken, result.expiresAt);
      activeFlow = null;
    } else if (result.status === "expired" || result.status === "denied") {
      activeFlow = null;
    }
    return {
      success: true, status: result.status,
      token: result.accessToken, email: result.email, userId: result.userId,
    };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

ipcMain.handle("auth:device-start", async () => startDeviceAuth());

ipcMain.handle("auth:device-poll", async (_event, userCode: string) => pollDeviceAuth(userCode));

ipcMain.handle("auth:get-session", () => cachedSession);

ipcMain.handle("auth:logout", async () => {
  cachedSession = null;
  activeFlow = null;
  try {
    const ses = session.defaultSession;
    const cookies = await ses.cookies.get({ domain: ".jexxx.us" });
    // Clear all Clerk-related cookies: __clerk_db_jwt, __session, __client, etc.
    const clerkCookieNames = ["__clerk_db_jwt", "__session", "__client", "client-uat", "client-preloaded-state"];
    for (const cookie of cookies) {
      if (clerkCookieNames.includes(cookie.name)) {
        await ses.cookies.remove(`https://${cookie.domain}${cookie.path}`, cookie.name);
      }
    }
  } catch { /* ignore */ }
  return { success: true };
});
