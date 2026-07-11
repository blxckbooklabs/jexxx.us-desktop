import { ipcMain } from "electron";
import { SECURE_BASE_URL } from "../shared/constants.js";

interface DeviceStartResponse {
  userCode: string;
  expiresIn: number;
}

interface DevicePollResponse {
  status: "pending" | "authorized" | "consumed" | "denied" | "expired" | "not_found";
  token?: string;
  email?: string;
  userId?: string;
  error?: string;
}

let cachedSession: {
  token: string;
  email: string;
  userId: string;
} | null = null;

/** PKCE state for the in-flight device authorization */
let activeFlow: {
  codeVerifier: string;
} | null = null;

export function getStoredSession() {
  return cachedSession;
}

export function setStoredSession(session: typeof cachedSession) {
  cachedSession = session;
}

/** Generate a PKCE code verifier (43-128 chars, high-entropy) */
function generateCodeVerifier(): string {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  const bytes = crypto.getRandomValues(new Uint8Array(64));
  return Array.from(bytes)
    .map((b) => chars[b % chars.length])
    .join("");
}

/** SHA256 hash → base64url (no padding) */
async function sha256Base64Url(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function startDeviceAuth(): Promise<{
  success: boolean;
  userCode?: string;
  expiresIn?: number;
  error?: string;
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
    const result = (await res.json()) as DeviceStartResponse;
    return { success: true, ...result };
  } catch (err) {
    activeFlow = null;
    return { success: false, error: String(err) };
  }
}

export async function pollDeviceAuth(userCode: string): Promise<{
  success: boolean;
  status?: string;
  token?: string;
  email?: string;
  userId?: string;
  error?: string;
}> {
  if (!activeFlow) {
    return { success: false, error: "No active auth flow — please start again" };
  }

  try {
    const res = await fetch(`${SECURE_BASE_URL}/api/auth/cli/poll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userCode,
        codeVerifier: activeFlow.codeVerifier,
      }),
    });
    if (!res.ok) throw new Error(`Device auth poll failed: ${res.status}`);
    const result = (await res.json()) as DevicePollResponse;

    if (result.status === "authorized" || result.status === "consumed") {
      if (result.token) {
        cachedSession = {
          token: result.token,
          email: result.email ?? "",
          userId: result.userId ?? "",
        };
        activeFlow = null;
      }
    } else if (result.status === "expired" || result.status === "denied") {
      activeFlow = null;
    }

    return { success: true, ...result };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

ipcMain.handle("auth:device-start", async () => {
  return startDeviceAuth();
});

ipcMain.handle("auth:device-poll", async (_event, userCode: string) => {
  return pollDeviceAuth(userCode);
});

ipcMain.handle("auth:get-session", () => {
  return cachedSession;
});

ipcMain.handle("auth:logout", () => {
  cachedSession = null;
  activeFlow = null;
  return { success: true };
});
