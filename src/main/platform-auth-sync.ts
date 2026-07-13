import { session, type BrowserWindow } from "electron";

const CLERK_AUTH_COOKIE_NAMES = [
  "__session",
  "__clerk_db_jwt",
  "__client",
  "client-uat",
] as const;

let shellWindow: BrowserWindow | null = null;
let lastAuthSignature = "";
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
  }, 600);
}

function buildAuthSignature(
  cookies: Electron.Cookie[],
): string {
  const relevant = cookies
    .filter((cookie) =>
      (CLERK_AUTH_COOKIE_NAMES as readonly string[]).includes(cookie.name),
    )
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .sort();
  return relevant.join("|");
}

async function refreshAuthSignature(): Promise<void> {
  try {
    const cookies = await session.defaultSession.cookies.get({
      domain: ".jexxx.us",
    });
    const next = buildAuthSignature(cookies);
    if (next === lastAuthSignature) return;
    lastAuthSignature = next;
    scheduleAuthSync();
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
    await refreshAuthSignature();
    return;
  }
  initialized = true;

  const cookies = await session.defaultSession.cookies.get({
    domain: ".jexxx.us",
  });
  lastAuthSignature = buildAuthSignature(cookies);

  session.defaultSession.cookies.on("changed", (_event, cookie) => {
    if (
      !(CLERK_AUTH_COOKIE_NAMES as readonly string[]).includes(cookie.name)
    ) {
      return;
    }
    void refreshAuthSignature();
  });
}