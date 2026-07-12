import { safeWebviewCall, type WebviewTag } from "./webview";

export type AppTheme = "light" | "dark" | "system";

function buildThemeInjectScript(theme: AppTheme): string {
  return `(function(){try{var t=${JSON.stringify(theme)};if(t!=="light"&&t!=="dark"&&t!=="system")return;localStorage.setItem("jexxxus-theme",t);document.cookie="jexxxus-theme="+encodeURIComponent(t)+"; path=/; max-age=31536000; SameSite=Lax; domain=.jexxx.us";var resolved=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.remove("light","dark");document.documentElement.classList.add(resolved?"dark":"light");document.documentElement.style.colorScheme=resolved?"dark":"light";window.dispatchEvent(new CustomEvent("jexxxus:themechange",{detail:t}));}catch(e){}})();`;
}

export function applyThemeToWebview(
  webview: WebviewTag | null | undefined,
  theme: AppTheme,
): void {
  safeWebviewCall(webview, (wv) => {
    wv.executeJavaScript?.(buildThemeInjectScript(theme));
  });
}

export function applyThemeToAllWebviews(theme: AppTheme): void {
  document.querySelectorAll("webview").forEach((node) => {
    applyThemeToWebview(node as WebviewTag, theme);
  });
}