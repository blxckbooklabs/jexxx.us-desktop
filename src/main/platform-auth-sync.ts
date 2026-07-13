import { session, type BrowserWindow } from "electron";

const WATCHED_COOKIE_NAMES = [
  "__session",
  "__clerk_db_jwt",
  "__client",
] as const;

let shellWindow: BrowserWindow | null = null;
let lastFingerprint: string | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;

function sendAuthSync(): void {
  const win = shellWindow;
  if (!win || win.isDestroyed()) return;
  try {
    if (win.webContents.isDestroyed()) return;
    win.webContents.send("platform-auth:sync");
  } catch {
    /* window gone */
  }
}

function scheduleAuthSync(): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    sendAuthSync();
  }, 800);
}

function sessionFingerprint(cookies: Electron.Cookie[]): string {
  const byName = new Map<string, string>();
  for (const cookie of cookies) {
    if (
      !(WATCHED_COOKIE_NAMES as readonly string[]).includes(cookie.name)
    ) {
      continue;
    }
    const value = cookie.value ?? "";
    if (value.length < 8) continue;
    const existing = byName.get(cookie.name);
    if (!existing || value.length > existing.length) {
      byName.set(cookie.name, value);
    }
  }

  const parts: string[] = [];
  for (const name of WATCHED_COOKIE_NAMES) {
    const value = byName.get(name);
    if (!value) {
      parts.push(`${name}:`);
      continue;
    }
    const prefix = value.slice(0, 48);
    parts.push(`${name}:${prefix}:${value.length}`);
  }
  return parts.join("|");
}

async function refreshAuthState(triggerSync: boolean): Promise<void> {
  try {
    const cookies = await session.defaultSession.cookies.get({
      domain: ".jexxx.us",
    });
    const fingerprint = sessionFingerprint(cookies);

    if (lastFingerprint === null) {
      lastFingerprint = fingerprint;
      return;
    }

    if (fingerprint === lastFingerprint) return;
    lastFingerprint = fingerprint;

    if (triggerSync) {
      scheduleAuthSync();
    }
  } catch {
    /* ignore */
  }
}

/** Notify renderer to reload all platform webviews (app login/logout). */
export function notifyPlatformAuthSync(): void {
  void refreshAuthState(false).then(() => {
    scheduleAuthSync();
  });
}

export function setPlatformAuthSyncWindow(win: BrowserWindow): void {
  shellWindow = win;
}

export async function initPlatformAuthSync(win: BrowserWindow): Promise<void> {
  shellWindow = win;
  if (initialized) {
    await refreshAuthState(false);
    return;
  }
  initialized = true;

  await refreshAuthState(false);

  session.defaultSession.cookies.on("changed", (_event, cookie) => {
    if (
      !(WATCHED_COOKIE_NAMES as readonly string[]).includes(cookie.name)
    ) {
      return;
    }
    void refreshAuthState(true);
  });
}