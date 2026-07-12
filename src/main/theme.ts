import { session, ipcMain, BrowserWindow } from "electron";

const THEME_COOKIE = "jexxxus-theme";
let currentTheme: "light" | "dark" | "system" = "system";
let mainWindow: BrowserWindow | null = null;

export function setThemeWindow(win: BrowserWindow): void {
  mainWindow = win;
}

export function getCurrentTheme(): "light" | "dark" | "system" {
  return currentTheme;
}

/** Read the jexxxus-theme cookie from the Electron session */
async function readThemeCookie(): Promise<"light" | "dark" | "system" | null> {
  try {
    const ses = session.defaultSession;
    const cookies = await ses.cookies.get({ name: THEME_COOKIE });
    if (cookies.length > 0) {
      const val = cookies[0].value;
      if (val === "light" || val === "dark" || val === "system") {
        return val;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function sendThemeToRenderer(theme: "light" | "dark" | "system"): void {
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;
  try {
    if (win.webContents.isDestroyed()) return;
    win.webContents.send("theme:change", theme);
  } catch {
    /* window gone */
  }
}

/** Apply theme to the native app and notify renderer */
function applyTheme(theme: "light" | "dark" | "system"): void {
  if (theme === currentTheme) return;
  currentTheme = theme;
  sendThemeToRenderer(theme);
}

/** Initialize theme monitoring — call after window is created */
export async function initThemeMonitoring(win: BrowserWindow): Promise<void> {
  mainWindow = win;

  // Read initial theme from cookie
  const initial = await readThemeCookie();
  if (initial) {
    currentTheme = initial;
    // Send initial theme after a short delay so renderer is ready
    setTimeout(() => {
      sendThemeToRenderer(initial);
    }, 100);
  }

  // Listen for cookie changes (fires when webview changes theme)
  session.defaultSession.cookies.on("changed", async (_e, cookie, cause) => {
    if (cookie.name === THEME_COOKIE && cause !== "overwrite") {
      const theme = await readThemeCookie();
      if (theme) {
        applyTheme(theme);
      }
    }
  });

  // Also poll every 500ms as a fallback (cookie changes from webview
  // don't always trigger the 'changed' event reliably)
  setInterval(async () => {
    const theme = await readThemeCookie();
    if (theme) {
      applyTheme(theme);
    }
  }, 500);
}

/** Set the theme from the native app UI (e.g., if we add a native toggle) */
export async function setTheme(theme: "light" | "dark" | "system"): Promise<void> {
  currentTheme = theme;
  sendThemeToRenderer(theme);

  // Write the cookie so webviews pick it up
  try {
    const ses = session.defaultSession;
    const subdomains = [
      "https://blxckbook.jexxx.us",
      "https://dxsh.blxckbook.jexxx.us",
      "https://dxsh.nxt.jexxx.us",
      "https://secure.jexxx.us",
      "https://tv.jexxx.us",
      "https://veil.jexxx.us",
      "https://music.jexxx.us",
    ];
    for (const url of subdomains) {
      await ses.cookies.set({
        url,
        name: THEME_COOKIE,
        value: theme,
        domain: ".jexxx.us",
        path: "/",
        secure: true,
        httpOnly: false,
        expirationDate: Math.floor((Date.now() + 365 * 24 * 60 * 60 * 1000) / 1000),
      });
    }
  } catch (err) {
    console.error("[theme] Failed to set theme cookie:", err);
  }
}

ipcMain.handle("theme:get", () => currentTheme);

ipcMain.handle("theme:set", (_event, theme: "light" | "dark" | "system") => {
  setTheme(theme);
  return { success: true };
});