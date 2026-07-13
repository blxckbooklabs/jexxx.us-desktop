import { session, ipcMain, BrowserWindow } from "electron";
import { PLATFORM_ORIGINS } from "../shared/constants.js";

const THEME_COOKIE = "jexxxus-theme";
type Theme = "light" | "dark" | "system";

let currentTheme: Theme = "system";
let mainWindow: BrowserWindow | null = null;
let lastWebThemeAt = 0;

export function setThemeWindow(win: BrowserWindow): void {
  mainWindow = win;
}

export function getCurrentTheme(): Theme {
  return currentTheme;
}

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

function cookieUrl(cookie: Electron.Cookie): string {
  const host = (cookie.domain ?? "").replace(/^\./, "");
  const path = cookie.path ?? "/";
  return `https://${host}${path}`;
}

async function clearThemeCookies(): Promise<void> {
  const ses = session.defaultSession;
  const cookies = await ses.cookies.get({ name: THEME_COOKIE });
  for (const cookie of cookies) {
    try {
      await ses.cookies.remove(cookieUrl(cookie), THEME_COOKIE);
    } catch {
      /* ignore */
    }
  }
}

/** Read the canonical jexxxus-theme cookie from the Electron session */
async function readThemeCookie(): Promise<Theme | null> {
  try {
    for (const origin of PLATFORM_ORIGINS) {
      const cookies = await session.defaultSession.cookies.get({
        url: origin,
        name: THEME_COOKIE,
      });
      const match = cookies.find((cookie) => isTheme(cookie.value));
      if (match) return match.value as Theme;
    }

    const cookies = await session.defaultSession.cookies.get({
      name: THEME_COOKIE,
    });
    const valid = cookies.filter((cookie) => isTheme(cookie.value));
    if (valid.length === 0) return null;

    const domainCookie = valid.find((cookie) => cookie.domain === ".jexxx.us");
    if (domainCookie) return domainCookie.value as Theme;

    return valid[valid.length - 1].value as Theme;
  } catch {
    return null;
  }
}

function sendThemeToRenderer(theme: Theme): void {
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;
  try {
    if (win.webContents.isDestroyed()) return;
    win.webContents.send("theme:change", theme);
  } catch {
    /* window gone */
  }
}

async function syncThemeCookies(theme: Theme): Promise<void> {
  try {
    const ses = session.defaultSession;
    await clearThemeCookies();

    const expirationDate = Math.floor(
      (Date.now() + 365 * 24 * 60 * 60 * 1000) / 1000,
    );

    for (const origin of PLATFORM_ORIGINS) {
      await ses.cookies.set({
        url: origin,
        name: THEME_COOKIE,
        value: theme,
        domain: ".jexxx.us",
        path: "/",
        secure: false,
        httpOnly: false,
        sameSite: "lax",
        expirationDate,
      });
    }
  } catch (err) {
    console.error("[theme] Failed to set theme cookie:", err);
  }
}

/** Apply theme to the native app and notify renderer */
function applyTheme(theme: Theme): void {
  if (theme === currentTheme) return;
  currentTheme = theme;
  sendThemeToRenderer(theme);
}

/** Initialize theme monitoring — call after window is created */
export async function initThemeMonitoring(win: BrowserWindow): Promise<void> {
  mainWindow = win;

  const initial = await readThemeCookie();
  if (initial) {
    currentTheme = initial;
    setTimeout(() => {
      sendThemeToRenderer(initial);
    }, 100);
  }

  session.defaultSession.cookies.on("changed", async (_e, cookie) => {
    if (cookie.name !== THEME_COOKIE) return;
    if (Date.now() - lastWebThemeAt < 1500) return;
    const theme = await readThemeCookie();
    if (theme) {
      applyTheme(theme);
    }
  });
}

/** Set the theme from the native app UI and sync to all platform origins */
export async function setTheme(theme: Theme): Promise<void> {
  currentTheme = theme;
  sendThemeToRenderer(theme);
  await syncThemeCookies(theme);
}

/** Webview reported a user theme change — sync app + cookies */
export async function applyThemeFromWeb(theme: Theme): Promise<void> {
  if (!isTheme(theme)) return;
  lastWebThemeAt = Date.now();
  currentTheme = theme;
  sendThemeToRenderer(theme);
  await syncThemeCookies(theme);
}

ipcMain.handle("theme:get", () => currentTheme);

ipcMain.handle("theme:set", (_event, theme: Theme) => {
  if (!isTheme(theme)) return { success: false };
  void setTheme(theme);
  return { success: true };
});

ipcMain.handle("theme:report-from-web", (_event, theme: Theme) => {
  if (!isTheme(theme)) return { success: false };
  void applyThemeFromWeb(theme);
  return { success: true };
});