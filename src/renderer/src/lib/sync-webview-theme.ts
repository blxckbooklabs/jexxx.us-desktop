import { applyThemeToWebview, type AppTheme } from "./apply-platform-theme";
import type { WebviewTag } from "./webview";

const READ_WEB_THEME_SCRIPT = `(() => {
  try {
    const stored = localStorage.getItem("jexxxus-theme");
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {}
  return null;
})()`;

export async function syncThemeFromWebview(
  webview: WebviewTag | null | undefined,
  fallbackTheme: AppTheme,
): Promise<void> {
  if (!webview) return;

  try {
    const value = await webview.executeJavaScript?.(READ_WEB_THEME_SCRIPT);
    if (value === "light" || value === "dark" || value === "system") {
      await window.jexxxus.theme.reportFromWeb(value);
      return;
    }
  } catch {
    /* guest not ready */
  }

  applyThemeToWebview(webview, fallbackTheme);
}