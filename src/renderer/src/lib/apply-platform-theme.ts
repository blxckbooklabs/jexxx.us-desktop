import { safeWebviewCall, type WebviewTag } from "./webview";

export type AppTheme = "light" | "dark" | "system";

const lastPushedByWebview = new WeakMap<WebviewTag, AppTheme>();

function buildThemeInjectScript(theme: AppTheme): string {
  return `(function(){try{var t=${JSON.stringify(theme)};if(t!=="light"&&t!=="dark"&&t!=="system")return;localStorage.setItem("jexxxus-theme",t);document.cookie="jexxxus-theme="+encodeURIComponent(t)+"; path=/; max-age=31536000; SameSite=Lax; domain=.jexxx.us";if(window.__JEXXXUS_THEME_HOOK_LAST__!==undefined)window.__JEXXXUS_THEME_HOOK_LAST__=t;window.__JEXXXUS_THEME_POLL_LAST__=t;var resolved=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.remove("light","dark");document.documentElement.classList.add(resolved?"dark":"light");document.documentElement.style.colorScheme=resolved?"dark":"light";window.dispatchEvent(new CustomEvent("jexxxus:themechange",{detail:{theme:t}}));}catch(e){}})();`;
}

export function clearThemePushCache(
  webview: WebviewTag | null | undefined,
): void {
  if (webview) lastPushedByWebview.delete(webview);
}

export function applyThemeToWebview(
  webview: WebviewTag | null | undefined,
  theme: AppTheme,
  force = false,
): void {
  if (!webview) return;
  if (!force && lastPushedByWebview.get(webview) === theme) return;
  lastPushedByWebview.set(webview, theme);

  safeWebviewCall(webview, (wv) => {
    wv.executeJavaScript?.(buildThemeInjectScript(theme));
  });
}

export function applyThemeToAllWebviews(theme: AppTheme, force = false): void {
  document.querySelectorAll("webview").forEach((node) => {
    applyThemeToWebview(node as WebviewTag, theme, force);
  });
}