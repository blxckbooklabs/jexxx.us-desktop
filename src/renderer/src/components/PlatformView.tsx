import { useRef, useEffect, useState, useCallback } from "react";
import type { AppTheme } from "../lib/apply-platform-theme";
import { syncThemeFromWebview } from "../lib/sync-webview-theme";
import { installThemeBridgeHook } from "../lib/theme-bridge-hook";
import { registerPlatformGuest } from "../lib/apply-platform-zoom";
import { safeWebviewCall, type WebviewTag } from "../lib/webview";

interface PlatformViewProps {
  url: string;
  active: boolean;
  platformId: string;
  zoomFactor: number;
  loadEnabled: boolean;
  appTheme: AppTheme;
  webviewPreload: string;
}

const VIEWPORT_FIX_CSS = `
  html {
    height: 100% !important;
  }
  body {
    min-height: 100% !important;
    overflow: auto !important;
  }
`;

function applyWebviewBounds(webview: WebviewTag, width: number, height: number): void {
  if (width <= 0 || height <= 0) return;
  webview.style.position = "absolute";
  webview.style.top = "0";
  webview.style.left = "0";
  webview.style.width = `${width}px`;
  webview.style.height = `${height}px`;
  webview.style.display = "flex";
  webview.style.border = "none";
}

export default function PlatformView({
  url,
  active,
  platformId,
  zoomFactor,
  loadEnabled,
  appTheme,
  webviewPreload,
}: PlatformViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const webviewRef = useRef<WebviewTag | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [guestReady, setGuestReady] = useState(false);
  const hasLoadedRef = useRef(false);

  const syncWebviewSize = useCallback(() => {
    const container = containerRef.current;
    const webview = webviewRef.current;
    if (!container || !webview) return;

    const { width, height } = container.getBoundingClientRect();
    applyWebviewBounds(webview, Math.floor(width), Math.floor(height));
  }, []);

  const focusWebview = useCallback(() => {
    window.jexxxus.terminal.setActive(false);
    webviewRef.current?.focus();
  }, []);

  const applyGuestApis = useCallback(() => {
    const webview = webviewRef.current;
    if (!webview) return;
    syncWebviewSize();
    safeWebviewCall(webview, (wv) => {
      wv.insertCSS?.(VIEWPORT_FIX_CSS);
      if (wv.getZoomFactor?.() !== zoomFactor) {
        wv.setZoomFactor?.(zoomFactor);
      }
    });
  }, [syncWebviewSize, zoomFactor]);

  useEffect(() => {
    setGuestReady(false);
    setHasLoaded(false);
    hasLoadedRef.current = false;
    setError(null);
    setLoading(loadEnabled);
  }, [loadEnabled, url]);

  useEffect(() => {
    const webview = webviewRef.current;
    if (!webview || !loadEnabled) return;

    const registerGuest = () => {
      registerPlatformGuest(platformId, webview);
    };

    const handleThemeIpc = (event: Event) => {
      const ipc = event as Event & { channel?: string; args?: unknown[] };
      if (ipc.channel !== "jexxxus-theme") return;
      const theme = ipc.args?.[0];
      if (theme === "light" || theme === "dark" || theme === "system") {
        void window.jexxxus.theme.reportFromWeb(theme);
      }
    };

    const syncDashboardCookies = () => {
      if (platformId === "blxckbook" || platformId === "nxt") {
        void window.jexxxus.auth.syncCookies?.();
      }
    };

    const handleDomReady = () => {
      setGuestReady(true);
      applyGuestApis();
      installThemeBridgeHook(webview);
      syncDashboardCookies();
      void syncThemeFromWebview(webview, appTheme);
      registerGuest();
      safeWebviewCall(webview, (wv) => {
        wv.setZoomFactor?.(zoomFactor);
      });
    };

    const handleDidAttach = () => {
      registerGuest();
    };

    const handleFinishLoad = () => {
      setLoading(false);
      setError(null);
      setHasLoaded(true);
      hasLoadedRef.current = true;
      applyGuestApis();
      installThemeBridgeHook(webview);
      syncDashboardCookies();
      void syncThemeFromWebview(webview, appTheme);
      registerGuest();
      safeWebviewCall(webview, (wv) => {
        wv.setZoomFactor?.(zoomFactor);
      });
    };

    const handleNavigate = () => {
      registerGuest();
    };

    const handleFailLoad = (_e: unknown) => {
      const event = _e as {
        isMainFrame?: boolean;
        errorDescription?: string;
        errorCode?: number;
      };
      if (!event?.isMainFrame) return;

      // Reload/navigation cancels the prior request — not a real failure.
      if (event.errorCode === -3 || event.errorCode === -2) return;

      console.error(
        `[PlatformView] Failed to load ${url}:`,
        event.errorCode,
        event.errorDescription,
      );
      setLoading(false);
      setError(event.errorDescription ?? "Failed to load");
    };

    const handleDidStartLoading = () => {
      if (!hasLoadedRef.current) setLoading(true);
    };

    const handleResize = () => {
      requestAnimationFrame(syncWebviewSize);
    };

    const handleWebviewFocus = () => {
      window.jexxxus.terminal.setActive(false);
    };

    const handleNewWindow = (e: any) => {
      const newUrl = e.url;
      if (!newUrl) return;
      
      // If the URL belongs to the JEXXXUS/BLXCKBOOK/NXT ecosystem, load it in the webview
      const isEcosystem = [
        "jexxx.us",
        "blxckbook.jexxx.us",
        "blxckchat.jexxx.us",
        "veil.jexxx.us",
        "tv.jexxx.us",
        "law.jexxx.us",
        "docs.jexxx.us",
        "wing6.jexxx.us",
        "nxt.jexxx.us"
      ].some(domain => {
        try {
          const parsed = new URL(newUrl);
          return parsed.hostname === domain || parsed.hostname.endsWith("." + domain);
        } catch {
          return false;
        }
      });

      if (isEcosystem) {
        safeWebviewCall(webview, (wv) => {
          if (wv.loadURL) {
            wv.loadURL(newUrl);
          } else {
            wv.setAttribute("src", newUrl);
          }
        });
      } else {
        void window.jexxxus.shell.openExternal(newUrl);
      }
    };

    webview.addEventListener("ipc-message", handleThemeIpc);
    webview.addEventListener("dom-ready", handleDomReady);
    webview.addEventListener("did-attach", handleDidAttach);
    webview.addEventListener("did-finish-load", handleFinishLoad);
    webview.addEventListener("did-navigate", handleNavigate);
    webview.addEventListener("did-navigate-in-page", handleNavigate);
    webview.addEventListener("did-fail-load", handleFailLoad);
    webview.addEventListener("did-start-loading", handleDidStartLoading);
    webview.addEventListener("resize", handleResize);
    webview.addEventListener("focus", handleWebviewFocus);
    webview.addEventListener("new-window", handleNewWindow);

    return () => {
      webview.removeEventListener("ipc-message", handleThemeIpc);
      webview.removeEventListener("dom-ready", handleDomReady);
      webview.removeEventListener("did-attach", handleDidAttach);
      webview.removeEventListener("did-finish-load", handleFinishLoad);
      webview.removeEventListener("did-navigate", handleNavigate);
      webview.removeEventListener("did-navigate-in-page", handleNavigate);
      webview.removeEventListener("did-fail-load", handleFailLoad);
      webview.removeEventListener("did-start-loading", handleDidStartLoading);
      webview.removeEventListener("resize", handleResize);
      webview.removeEventListener("focus", handleWebviewFocus);
      webview.removeEventListener("new-window", handleNewWindow);
    };
  }, [url, loadEnabled, syncWebviewSize, applyGuestApis, appTheme, platformId, zoomFactor]);

  useEffect(() => {
    if (!loadEnabled) return;
    requestAnimationFrame(syncWebviewSize);
  }, [loadEnabled, syncWebviewSize]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !loadEnabled) return;

    syncWebviewSize();
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(syncWebviewSize);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [syncWebviewSize, active, loadEnabled]);

  useEffect(() => {
    if (!loadEnabled) return;
    safeWebviewCall(webviewRef.current, (wv) => {
      wv.setZoomFactor?.(zoomFactor);
    });
  }, [guestReady, loadEnabled, zoomFactor, active]);

  useEffect(() => {
    if (!active || !loadEnabled) return;
    window.jexxxus?.platformZoom?.setActive?.(platformId);
    requestAnimationFrame(() => {
      syncWebviewSize();
      registerPlatformGuest(platformId, webviewRef.current);
      safeWebviewCall(webviewRef.current, (wv) => {
        wv.setZoomFactor?.(zoomFactor);
      });
      void syncThemeFromWebview(webviewRef.current, appTheme);
      webviewRef.current?.focus();
    });
  }, [active, loadEnabled, syncWebviewSize, zoomFactor, appTheme, platformId]);

  return (
    <div
      ref={containerRef}
      data-platform-id={platformId}
      className="absolute inset-0 overflow-hidden"
      style={{
        background: "var(--bg-primary)",
        visibility: active ? "visible" : "hidden",
        zIndex: active ? 1 : 0,
        pointerEvents: active ? "auto" : "none",
      }}
      onMouseDown={() => {
        if (active) focusWebview();
      }}
    >
      {loading && !hasLoaded && active && loadEnabled && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center"
          style={{ background: "var(--bg-primary)" }}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-jexxxus-pink/30 border-t-jexxxus-pink" />
            <div className="text-xs" style={{ color: "var(--text-faint)" }}>
              Loading…
            </div>
          </div>
        </div>
      )}
      {error && !loading && active && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center"
          style={{ background: "var(--bg-primary)" }}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="text-sm text-red-400/80">Failed to load page</div>
            <div className="text-xs" style={{ color: "var(--text-faint)" }}>
              {error}
            </div>
            <button
              onClick={() => {
                setLoading(true);
                setError(null);
                safeWebviewCall(webviewRef.current, (wv) => wv.reload?.());
              }}
              className="mt-2 rounded-full bg-jexxxus-pink/15 px-4 py-1.5 text-xs text-jexxxus-pink hover:bg-jexxxus-pink/25"
            >
              Retry
            </button>
          </div>
        </div>
      )}
      <webview
        ref={(node) => {
          webviewRef.current = node as WebviewTag | null;
        }}
        src={loadEnabled ? url : "about:blank"}
        preload={webviewPreload}
        partition="persist:default"
        tabIndex={-1}
        allowpopups={"true" as any}
        webpreferences={
          "allowRunningInsecureContent=true,contextIsolation=true,nativeWindowOpen=true" as any
        }
      />
    </div>
  );
}