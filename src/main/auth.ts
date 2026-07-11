import { ipcMain } from "electron";
import { SECURE_BASE_URL } from "../shared/constants.js";

interface DeviceStartResponse {
  userCode: string;
  expiresIn: number;
}

interface DevicePollResponse {
  status: "pending" | "approved" | "expired" | "denied";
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

export function getStoredSession() {
  return cachedSession;
}

export function setStoredSession(session: typeof cachedSession) {
  cachedSession = session;
}

export async function startDeviceAuth(codeChallenge: string): Promise<DeviceStartResponse> {
  const res = await fetch(`${SECURE_BASE_URL}/api/auth/cli/device/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ codeChallenge }),
  });
  if (!res.ok) throw new Error(`Device auth start failed: ${res.status}`);
  return res.json();
}

export async function pollDeviceAuth(userCode: string): Promise<DevicePollResponse> {
  const res = await fetch(`${SECURE_BASE_URL}/api/auth/cli/poll`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userCode }),
  });
  if (!res.ok) throw new Error(`Device auth poll failed: ${res.status}`);
  return res.json();
}

ipcMain.handle("auth:device-start", async (_event, codeChallenge: string) => {
  try {
    const result = await startDeviceAuth(codeChallenge);
    return { success: true, ...result };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});

ipcMain.handle("auth:device-poll", async (_event, userCode: string) => {
  try {
    const result = await pollDeviceAuth(userCode);
    if (result.status === "approved" && result.token) {
      cachedSession = {
        token: result.token,
        email: result.email ?? "",
        userId: result.userId ?? "",
      };
    }
    return { success: true, ...result };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});

ipcMain.handle("auth:get-session", () => {
  return cachedSession;
});

ipcMain.handle("auth:logout", () => {
  cachedSession = null;
  return { success: true };
});
