import { session, ipcMain, BrowserWindow, nativeTheme } from "electron";
import { PLATFORM_ORIGINS } from "../shared/constants.js";
import { isTrustedShellSender } from "./ipc-guard.js";

const THEME_COOKIE = "jexxxus-theme";
type Theme = "light" | "dark" | "system";

let currentTheme: Theme = "system";
let mainWindow: BrowserWindow | null = null;
let lastWebThemeAt = 0;
let lastAppThemeWriteAt = 0;
let cookieListenerRegistered = false;

export function setThemeWindow(win: BrowserWindow): void {
  mainWindow = win;
}

export function getCurrentTheme(): Theme {
  return currentTheme;
}

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

function isTrustedThemeDomain(domain?: string): boolean {
  if (!domain) return false;
  const d = domain.toLowerCase();
  return d === ".jexxx.us" || d === "jexxx.us" || d.endsWith(".jexxx.us");
}

/** Read the canonical jexxxus-theme cookie from trusted .jexxx.us origins only */
async function readThemeCookie(): Promise<Theme | null> {
  try {
    const cookies = await session.defaultSession.cookies.get({
      name: THEME_COOKIE,
    });
    const valid = cookies.filter(
      (cookie) =>
        isTrustedThemeDomain(cookie.domain) && isTheme(cookie.value),
    );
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
    lastAppThemeWriteAt = Date.now();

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
        secure: true,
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
  nativeTheme.themeSource = theme;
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
    nativeTheme.themeSource = initial;
    setTimeout(() => {
      sendThemeToRenderer(initial);
    }, 100);
  } else {
    nativeTheme.themeSource = currentTheme;
  }

  if (!cookieListenerRegistered) {
    cookieListenerRegistered = true;
    session.defaultSession.cookies.on("changed", async (_e, cookie) => {
      if (cookie.name !== THEME_COOKIE) return;
      if (!isTrustedThemeDomain(cookie.domain)) return;
      if (Date.now() - lastWebThemeAt < 2000) return;
      if (Date.now() - lastAppThemeWriteAt < 2000) return;
      const theme = await readThemeCookie();
      if (theme && theme !== currentTheme) {
        applyTheme(theme);
      }
    });
  }
}

/** Set the theme from the native app UI and sync to all platform origins */
export async function setTheme(theme: Theme): Promise<void> {
  nativeTheme.themeSource = theme;
  if (theme === currentTheme) {
    await syncThemeCookies(theme);
    return;
  }
  currentTheme = theme;
  sendThemeToRenderer(theme);
  await syncThemeCookies(theme);
}

/** Webview reported a user theme change — sync app + cookies */
export async function applyThemeFromWeb(theme: Theme): Promise<void> {
  if (!isTheme(theme)) return;
  nativeTheme.themeSource = theme;
  if (theme === currentTheme) return;
  lastWebThemeAt = Date.now();
  currentTheme = theme;
  sendThemeToRenderer(theme);
  await syncThemeCookies(theme);
}

ipcMain.handle("theme:get", (event) => {
  if (!isTrustedShellSender(event)) return currentTheme;
  return currentTheme;
});

ipcMain.handle("theme:set", (event, theme: Theme) => {
  if (!isTrustedShellSender(event)) return { success: false };
  if (!isTheme(theme)) return { success: false };
  void setTheme(theme);
  return { success: true };
});

ipcMain.handle("theme:report-from-web", (event, theme: Theme) => {
  if (!isTrustedShellSender(event)) return { success: false };
  if (!isTheme(theme)) return { success: false };
  void applyThemeFromWeb(theme);
  return { success: true };
});