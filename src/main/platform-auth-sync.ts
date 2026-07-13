import { session, type BrowserWindow } from "electron";

const SESSION_COOKIE_NAMES = ["__session", "__clerk_db_jwt"] as const;

let shellWindow: BrowserWindow | null = null;
let lastAuthenticated: boolean | null = null;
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

function sessionIsAuthenticated(cookies: Electron.Cookie[]): boolean {
  return cookies.some(
    (cookie) =>
      (SESSION_COOKIE_NAMES as readonly string[]).includes(cookie.name) &&
      Boolean(cookie.value && cookie.value.length > 20),
  );
}

async function refreshAuthState(triggerSync: boolean): Promise<void> {
  try {
    const cookies = await session.defaultSession.cookies.get({
      domain: ".jexxx.us",
    });
    const authed = sessionIsAuthenticated(cookies);

    if (lastAuthenticated === null) {
      lastAuthenticated = authed;
      return;
    }

    if (authed === lastAuthenticated) return;
    lastAuthenticated = authed;

    if (triggerSync) {
      scheduleAuthSync();
    }
  } catch {
    /* ignore */
  }
}

/** Notify renderer to reload all platform webviews (app login/logout). */
export function notifyPlatformAuthSync(): void {
  scheduleAuthSync();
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

  session.defaultSession.cookies.on(
    "changed",
    (_event, cookie, _cause, removed) => {
      if (cookie.name !== "__session" && cookie.name !== "__clerk_db_jwt") {
        return;
      }
      if (removed) {
        void refreshAuthState(true);
        return;
      }
      void refreshAuthState(true);
    },
  );
}