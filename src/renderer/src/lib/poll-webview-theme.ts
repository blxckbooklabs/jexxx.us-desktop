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

export type AppTheme = "light" | "dark" | "system";

export async function readThemeFromWebview(
  webview: WebviewTag | null | undefined,
): Promise<AppTheme | null> {
  if (!webview) return null;
  try {
    const value = await webview.executeJavaScript?.(READ_WEB_THEME_SCRIPT);
    if (value === "light" || value === "dark" || value === "system") {
      return value;
    }
  } catch {
    /* guest not ready */
  }
  return null;
}