import { applyThemeToWebview, type AppTheme } from "./apply-platform-theme";
import { readThemeFromWebview } from "./poll-webview-theme";
import type { WebviewTag } from "./webview";

export async function syncThemeFromWebview(
  webview: WebviewTag | null | undefined,
  fallbackTheme: AppTheme,
): Promise<void> {
  const webTheme = await readThemeFromWebview(webview);
  if (webTheme && webTheme !== fallbackTheme) {
    await window.jexxxus.theme.reportFromWeb(webTheme);
    return;
  }

  applyThemeToWebview(webview, fallbackTheme);
}