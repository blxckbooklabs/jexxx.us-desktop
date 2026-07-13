import { session, type BrowserWindow } from "electron";

const SESSION_COOKIE_NAMES = ["__session", "__clerk_db_jwt"] as const;

const SYNC_DEBOUNCE_MS = 800;
const SYNC_COOLDOWN_MS = 4000;
const STARTUP_GRACE_MS = 5000;

let shellWindow: BrowserWindow | null = null;
let lastFingerprint: string | null = null;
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

function sessionFingerprint(cookies: Electron.Cookie[]): string {
  const session = pickSessionValue(cookies);
  if (!session) return "guest";
  return `authed:${session.slice(0, 48)}:${session.length}`;
}

async function readFingerprint(): Promise<string> {
  const cookies = await session.defaultSession.cookies.get({
    domain: ".jexxx.us",
  });
  return sessionFingerprint(cookies);
}

async function refreshAuthState(triggerSync: boolean): Promise<void> {
  try {
    const fingerprint = await readFingerprint();

    if (lastFingerprint === null) {
      lastFingerprint = fingerprint;
      return;
    }

    if (fingerprint === lastFingerprint) return;
    lastFingerprint = fingerprint;

    if (triggerSync) {
      scheduleAuthSync(false);
    }
  } catch {
    /* ignore */
  }
}

/** Notify renderer to reload all platform webviews (app login/logout). */
export function notifyPlatformAuthSync(): void {
  void readFingerprint().then((fingerprint) => {
    lastFingerprint = fingerprint;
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