/** Runs in the guest page (main world) — bridges theme events to the preload API. */
export const THEME_BRIDGE_HOOK_SCRIPT = `(function(){try{if(window.__JEXXXUS_THEME_HOOK__)return;window.__JEXXXUS_THEME_HOOK__=true;var r=function(t){try{window.__JEXXXUS_DESKTOP_THEME__&&window.__JEXXXUS_DESKTOP_THEME__.report(t);}catch(e){}};window.addEventListener("jexxxus:themechange",function(e){r(e.detail);});try{var bc=new BroadcastChannel("jexxxus-theme");bc.addEventListener("message",function(e){r(e.data);});}catch(e){}var last=window.__JEXXXUS_THEME_POLL_LAST__||null;function poll(){try{var v=localStorage.getItem("jexxxus-theme");if(v!=="light"&&v!=="dark"&&v!=="system")return;if(v===last)return;last=v;window.__JEXXXUS_THEME_POLL_LAST__=v;r(v);}catch(e){}}poll();window.setInterval(poll,500);}catch(e){}})();`;

export function installThemeBridgeHook(
  webview: { executeJavaScript?: (code: string) => Promise<unknown> } | null | undefined,
): void {
  if (!webview?.executeJavaScript) return;
  void webview.executeJavaScript(THEME_BRIDGE_HOOK_SCRIPT);
}