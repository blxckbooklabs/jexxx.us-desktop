import { session, type BrowserWindow } from "electron";

const SESSION_COOKIE_NAMES = ["__session", "__clerk_db_jwt"] as const;

const SYNC_DEBOUNCE_MS = 800;
const SYNC_COOLDOWN_MS = 4000;
const STARTUP_GRACE_MS = 5000;

let shellWindow: BrowserWindow | null = null;
let lastIdentity: string | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;
let initAt = 0;
let lastSyncAt = 0;

function sendAuthSync(): void {
  const win = shellWindow;
  if (!win || win.isDestroyed()) return;
  try {
    if (win.webContents.isDestroyed()) return;
    win.webContents.send("platform-auth:sync");
    lastSyncAt = Date.now();
  } catch {
    /* window gone */
  }
}

function scheduleAuthSync(force = false): void {
  if (!force) {
    if (Date.now() - initAt < STARTUP_GRACE_MS) return;
    if (Date.now() - lastSyncAt < SYNC_COOLDOWN_MS) return;
  }

  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    sendAuthSync();
  }, SYNC_DEBOUNCE_MS);
}

function pickSessionValue(cookies: Electron.Cookie[]): string | null {
  let best: string | null = null;
  for (const cookie of cookies) {
    if (
      !(SESSION_COOKIE_NAMES as readonly string[]).includes(cookie.name)
    ) {
      continue;
    }
    const value = cookie.value ?? "";
    if (value.length < 20) continue;
    if (!best || value.length > best.length) {
      best = value;
    }
  }
  return best;
}

function decodeJwtSub(token: string): string | null {
  const parts = token.split(".");
  if (parts.length < 2) return null;

  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = Buffer.from(padded, "base64").toString("utf8");
    const payload = JSON.parse(json) as { sub?: string };
    return typeof payload.sub === "string" && payload.sub.length > 0
      ? payload.sub
      : null;
  } catch {
    return null;
  }
}

function sessionIdentity(cookies: Electron.Cookie[]): string {
  const token = pickSessionValue(cookies);
  if (!token) return "guest";

  const sub = decodeJwtSub(token);
  if (sub) return `user:${sub}`;

  return `token:${token.length}`;
}

async function readIdentity(): Promise<string> {
  const [hostCookies, domainCookies] = await Promise.all([
    session.defaultSession.cookies.get({ url: "https://secure.jexxx.us" }),
    session.defaultSession.cookies.get({ domain: ".jexxx.us" }),
  ]);
  return sessionIdentity([...hostCookies, ...domainCookies]);
}

async function refreshAuthState(triggerSync: boolean): Promise<void> {
  try {
    const identity = await readIdentity();

    if (lastIdentity === null) {
      lastIdentity = identity;
      return;
    }

    if (identity === lastIdentity) return;
    lastIdentity = identity;

    if (triggerSync) {
      scheduleAuthSync(false);
    }
  } catch {
    /* ignore */
  }
}

/** Notify renderer to reload all platform webviews (app login/logout). */
export function notifyPlatformAuthSync(): void {
  void readIdentity().then((identity) => {
    lastIdentity = identity;
    scheduleAuthSync(true);
  });
}

export function setPlatformAuthSyncWindow(win: BrowserWindow): void {
  shellWindow = win;
}

export async function initPlatformAuthSync(win: BrowserWindow): Promise<void> {
  shellWindow = win;
  initAt = Date.now();

  if (initialized) {
    await refreshAuthState(false);
    return;
  }
  initialized = true;

  await refreshAuthState(false);

  session.defaultSession.cookies.on("changed", (_event, cookie) => {
    if (
      !(SESSION_COOKIE_NAMES as readonly string[]).includes(cookie.name)
    ) {
      return;
    }
    void refreshAuthState(true);
  });
}