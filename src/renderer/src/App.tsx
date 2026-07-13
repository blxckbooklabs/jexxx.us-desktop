import { useState, useEffect, useRef, useCallback } from "react";
import Sidebar from "./components/Sidebar";
import UpdateIndicator from "./components/UpdateIndicator";
import ThemeToggle from "./components/ThemeToggle";
import AccountMenu from "./components/AccountMenu";
import PlatformView from "./components/PlatformView";
import TerminalPanel from "./components/TerminalPanel";
import TerminalDockGuide from "./components/TerminalDockGuide";
import LoginScreen from "./components/LoginScreen";
import JexxxusOrbLogo from "./components/JexxxusOrbLogo";
import { usePlatformZoom } from "./hooks/usePlatformZoom";
import {
  applyZoomToPlatform,
  applyZoomToPlatforms,
  getPlatformWebview,
} from "./lib/apply-platform-zoom";
import { applyThemeToAllWebviews } from "./lib/apply-platform-theme";
import { readThemeFromWebview } from "./lib/poll-webview-theme";
import { reloadAllPlatforms } from "./lib/reload-all-platforms";
import { safeWebviewCall } from "./lib/webview";

import {
  type TerminalDock,
  type ContentBounds,
  TERMINAL_SIZE_MIN,
  TERMINAL_SIZE_MAX,
  TERMINAL_SIZE_DEFAULT,
  isHorizontalDock,
  nearestDock,
  getDockSlotOrders,
  getTerminalShellStyle,
} from "../../shared/terminal-dock";
import { RENDERER_PLATFORMS, getPlatformById } from "./lib/platforms";

type Theme = "light" | "dark" | "system";

const TERMINAL_DOCK_KEY = "jexxxus-terminal-dock";
const TERMINAL_SIZE_KEY = "jexxxus-terminal-size";
const ACTIVE_PLATFORM_KEY = "jexxxus-active-platform";

function loadActivePlatform(): string {
  const stored = localStorage.getItem(ACTIVE_PLATFORM_KEY);
  if (stored && getPlatformById(stored)) {
    return stored;
  }
  return "blxckbook";
}

function loadTerminalDock(): TerminalDock {
  const stored = localStorage.getItem(TERMINAL_DOCK_KEY);
  if (stored === "left" || stored === "right" || stored === "top" || stored === "bottom") {
    return stored;
  }
  return "right";
}

function loadTerminalSize(): number {
  const stored = Number(localStorage.getItem(TERMINAL_SIZE_KEY));
  if (Number.isFinite(stored) && stored >= TERMINAL_SIZE_MIN && stored <= TERMINAL_SIZE_MAX) {
    return stored;
  }
  return TERMINAL_SIZE_DEFAULT;
}

export default function App() {
  const [activePlatform, setActivePlatform] = useState<string>(loadActivePlatform);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [terminalMounted, setTerminalMounted] = useState(false);
  const [terminalDock, setTerminalDock] = useState<TerminalDock>(loadTerminalDock);
  const [terminalSize, setTerminalSize] = useState(loadTerminalSize);
  const [dockPreview, setDockPreview] = useState<TerminalDock | null>(null);
  const [isDockDragging, setIsDockDragging] = useState(false);
  const [contentBounds, setContentBounds] = useState<ContentBounds | null>(
    null,
  );
  const { getZoom, adjustZoom, resetZoom, zoomStep, platformZoom } =
    usePlatformZoom();
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [webviewsReady, setWebviewsReady] = useState(false);
  const [theme, setTheme] = useState<Theme>("system");
  const resizingRef = useRef(false);
  const dockDraggingRef = useRef(false);
  const dockDragPosRef = useRef({ x: 0, y: 0 });
  const contentBoundsRef = useRef<ContentBounds>({
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
  });
  const dockPreviewRafRef = useRef<number | null>(null);
  const platformAreaRef = useRef<HTMLDivElement>(null);
  const contentAreaRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<Theme>(theme);
  const webviewsReadyRef = useRef(false);
  const webviewPreload = window.jexxxus.webview.themePreload;

  themeRef.current = theme;
  webviewsReadyRef.current = webviewsReady;

  const handleZoomAction = useCallback(
    (action: "in" | "out" | "reset") => {
      const platformId = activePlatform;
      let zoom = getZoom(platformId);
      if (action === "in") {
        zoom = adjustZoom(platformId, zoomStep);
      } else if (action === "out") {
        zoom = adjustZoom(platformId, -zoomStep);
      } else {
        zoom = resetZoom(platformId);
      }
      applyZoomToPlatform(platformId, zoom);
    },
    [activePlatform, adjustZoom, resetZoom, getZoom, zoomStep],
  );

  useEffect(() => {
    localStorage.setItem(ACTIVE_PLATFORM_KEY, activePlatform);
  }, [activePlatform]);

  useEffect(() => {
    localStorage.setItem(TERMINAL_DOCK_KEY, terminalDock);
  }, [terminalDock]);

  useEffect(() => {
    localStorage.setItem(TERMINAL_SIZE_KEY, String(terminalSize));
  }, [terminalSize]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    if (theme === "light") {
      root.classList.add("light");
    } else if (theme === "dark") {
      // dark is the default (no class needed)
    }
    if (theme === "system") {
      const prefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
      if (!prefersDark) {
        root.classList.add("light");
      }
    }

    if (authenticated && webviewsReady) {
      applyThemeToAllWebviews(theme);
    }
  }, [theme, authenticated, webviewsReady]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (theme === "system") {
        const root = document.documentElement;
        root.classList.remove("light");
        if (!mq.matches) root.classList.add("light");
      }
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  useEffect(() => {
    window.jexxxus.theme.get().then((t: Theme) => {
      if (t) setTheme(t);
    });
    window.jexxxus.theme.onChange((t: Theme) => {
      setTheme(t);
    });
  }, []);

  useEffect(() => {
    window.jexxxus.auth.getSession().then((session) => {
      if (session?.token) {
        setAuthenticated(true);
      }
      setAuthChecking(false);
    });
  }, []);

  useEffect(() => {
    if (!authenticated) {
      setTerminalOpen(false);
      setTerminalMounted(false);
      void window.jexxxus.terminal.kill();
    }
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated) {
      setWebviewsReady(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      requestAnimationFrame(() => {
        if (!cancelled) {
          setWebviewsReady(true);
        }
      });
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [authenticated]);

  const clampTerminalSize = useCallback((value: number) => {
    return Math.max(TERMINAL_SIZE_MIN, Math.min(TERMINAL_SIZE_MAX, value));
  }, []);

  const handleResizeMouseDown = useCallback(() => {
    resizingRef.current = true;
    document.body.style.userSelect = "none";
    document.body.style.cursor = isHorizontalDock(terminalDock)
      ? "row-resize"
      : "col-resize";
  }, [terminalDock]);

  const handleDockDragStart = useCallback(() => {
    dockDraggingRef.current = true;
    setIsDockDragging(true);
    setDockPreview(terminalDock);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "grabbing";
  }, [terminalDock]);

  const syncContentBounds = useCallback(() => {
    const el = contentAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const bounds: ContentBounds = {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    };
    contentBoundsRef.current = bounds;
    setContentBounds(bounds);
  }, []);

  const handleTerminalToggle = useCallback(() => {
    setTerminalOpen((prev) => {
      const next = !prev;
      if (next) {
        setTerminalMounted(true);
        requestAnimationFrame(() => {
          requestAnimationFrame(syncContentBounds);
        });
      }
      return next;
    });
  }, [syncContentBounds]);

  // CLI keyboard capture is click-driven: terminal panel calls setActive(true),
  // webviews call setActive(false). Closing the panel releases CLI capture.
  useEffect(() => {
    if (!terminalOpen) {
      window.jexxxus.terminal.setActive(false);
    }
  }, [terminalOpen]);

  useEffect(() => {
    if (!authenticated || !webviewsReady) return;
    window.jexxxus?.platformZoom?.syncMap?.(platformZoom);
    applyZoomToPlatforms(RENDERER_PLATFORMS, getZoom);
  }, [authenticated, webviewsReady, platformZoom, getZoom, activePlatform]);

  useEffect(() => {
    if (!authenticated) return;
    window.jexxxus?.platformZoom?.setActive?.(activePlatform);
  }, [authenticated, activePlatform]);

  useEffect(() => {
    if (!authenticated) return;
    const onShortcut = window.jexxxus?.platformZoom?.onShortcut;
    if (!onShortcut) return;
    return onShortcut(handleZoomAction);
  }, [authenticated, handleZoomAction]);

  useEffect(() => {
    if (!authenticated) return;
    const onReload = window.jexxxus?.platformReload?.onShortcut;
    if (!onReload) return;
    return onReload((platformId) => {
      const target = platformId || activePlatform;
      safeWebviewCall(getPlatformWebview(target), (wv) => wv.reload?.());
    });
  }, [authenticated, activePlatform]);

  const reloadAllWebviews = useCallback(() => {
    reloadAllPlatforms(RENDERER_PLATFORMS);
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    const onSync = window.jexxxus?.platformAuth?.onSync;
    if (!onSync) return;
    return onSync(() => {
      if (webviewsReadyRef.current) {
        reloadAllWebviews();
      }
    });
  }, [authenticated, reloadAllWebviews]);

  useEffect(() => {
    if (!authenticated || !webviewsReady) return;

    const pollActiveWebviewTheme = async () => {
      const webTheme = await readThemeFromWebview(
        getPlatformWebview(activePlatform),
      );
      if (webTheme && webTheme !== themeRef.current) {
        await window.jexxxus.theme.reportFromWeb(webTheme);
      }
    };

    void pollActiveWebviewTheme();
    const interval = window.setInterval(() => {
      void pollActiveWebviewTheme();
    }, 400);

    return () => clearInterval(interval);
  }, [authenticated, webviewsReady, activePlatform]);

  useEffect(() => {
    const el = contentAreaRef.current;
    if (!el) return;
    syncContentBounds();
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(syncContentBounds);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [syncContentBounds, terminalOpen, terminalDock, terminalSize, authenticated]);

  useEffect(() => {
    const area = platformAreaRef.current;
    if (!area || !authenticated) return;

    const syncAllWebviews = () => {
      const { width, height } = area.getBoundingClientRect();
      const w = Math.floor(width);
      const h = Math.floor(height);
      if (w <= 0 || h <= 0) return;

      area.querySelectorAll("webview").forEach((node) => {
        const webview = node as HTMLElement & { style: CSSStyleDeclaration };
        webview.style.position = "absolute";
        webview.style.top = "0";
        webview.style.left = "0";
        webview.style.width = `${w}px`;
        webview.style.height = `${h}px`;
        webview.style.display = "flex";
      });
    };

    syncAllWebviews();
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(syncAllWebviews);
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, [activePlatform, terminalOpen, terminalDock, terminalSize, authenticated]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (dockDraggingRef.current) {
        dockDragPosRef.current = { x: e.clientX, y: e.clientY };
        if (dockPreviewRafRef.current !== null) {
          cancelAnimationFrame(dockPreviewRafRef.current);
        }
        dockPreviewRafRef.current = requestAnimationFrame(() => {
          dockPreviewRafRef.current = null;
          const bounds = contentBoundsRef.current;
          const next = nearestDock(e.clientX, e.clientY, bounds);
          setDockPreview((prev) => (prev === next ? prev : next));
        });
        return;
      }

      if (!resizingRef.current) return;

      const bounds = contentBoundsRef.current;
      if (isHorizontalDock(terminalDock)) {
        const fromTop = e.clientY - bounds.top;
        const fromBottom = bounds.bottom - e.clientY;
        const next = terminalDock === "top" ? fromTop : fromBottom;
        setTerminalSize(clampTerminalSize(next));
      } else {
        const fromLeft = e.clientX - bounds.left;
        const fromRight = bounds.right - e.clientX;
        const next = terminalDock === "left" ? fromLeft : fromRight;
        setTerminalSize(clampTerminalSize(next));
      }
    };

    const handleMouseUp = () => {
      if (resizingRef.current) {
        resizingRef.current = false;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
      if (dockDraggingRef.current) {
        dockDraggingRef.current = false;
        setIsDockDragging(false);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        if (dockPreviewRafRef.current !== null) {
          cancelAnimationFrame(dockPreviewRafRef.current);
          dockPreviewRafRef.current = null;
        }
        const { x, y } = dockDragPosRef.current;
        const next = nearestDock(x, y, contentBoundsRef.current);
        if (next !== terminalDock) {
          setTerminalDock(next);
        }
        setDockPreview(null);
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [terminalDock, clampTerminalSize]);

  useEffect(() => {
    if (!authenticated) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inTerminal = Boolean(target.closest("[data-terminal-panel]"));
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.getAttribute("contenteditable") === "true" ||
        inTerminal;

      // Shell shortcuts only when focus is not in the CLI xterm panel.
      if (inTerminal) return;

      const activeWebview = getPlatformWebview(activePlatform);

      if (e.metaKey && e.key === "[") {
        e.preventDefault();
        safeWebviewCall(activeWebview, (wv) => wv.goBack?.());
        return;
      }
      if (e.metaKey && e.key === "]") {
        e.preventDefault();
        safeWebviewCall(activeWebview, (wv) => wv.goForward?.());
        return;
      }

      if (e.metaKey && e.key === "ArrowLeft" && !isTyping) {
        e.preventDefault();
        safeWebviewCall(activeWebview, (wv) => wv.goBack?.());
        return;
      }
      if (e.metaKey && e.key === "ArrowRight" && !isTyping) {
        e.preventDefault();
        safeWebviewCall(activeWebview, (wv) => wv.goForward?.());
        return;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [authenticated, activePlatform]);

  useEffect(() => {
    if (!authenticated || !webviewsReady) return;

    requestAnimationFrame(() => {
      syncContentBounds();
      const area = platformAreaRef.current;
      if (!area) return;

      const { width, height } = area.getBoundingClientRect();
      const w = Math.floor(width);
      const h = Math.floor(height);
      if (w <= 0 || h <= 0) return;

      area.querySelectorAll("webview").forEach((node) => {
        const webview = node as HTMLElement & { style: CSSStyleDeclaration };
        webview.style.position = "absolute";
        webview.style.top = "0";
        webview.style.left = "0";
        webview.style.width = `${w}px`;
        webview.style.height = `${h}px`;
        webview.style.display = "flex";
      });
    });
  }, [authenticated, webviewsReady, syncContentBounds]);

  if (authChecking) {
    return (
      <div
        className="flex h-screen items-center justify-center"
        style={{ background: "var(--bg-primary)" }}
      >
        <div className="crt-overlay" />
        <div className="grain-overlay" />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <JexxxusOrbLogo size="md" />
          <div
            className="font-extended text-sm animate-pulse"
            style={{ color: "var(--text-primary)" }}
          >
            JEXXXUS
          </div>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <>
        <div className="crt-overlay" />
        <div className="grain-overlay" />
        <LoginScreen
          onAuthenticated={() => {
            setAuthenticated(true);
          }}
        />
      </>
    );
  }

  const platforms = RENDERER_PLATFORMS;
  const horizontalDock = isHorizontalDock(terminalDock);
  const slotOrders = getDockSlotOrders(terminalDock);

  const mainContent = (
    <div
      ref={contentAreaRef}
      className="relative flex min-h-0 min-w-0 flex-1 basis-0"
      style={{
        flexDirection: horizontalDock ? "column" : "row",
      }}
    >
      <div
        ref={platformAreaRef}
        className="relative min-h-0 min-w-0 flex-1 basis-0 overflow-hidden"
        style={{ order: slotOrders.platform }}
      >
        {!webviewsReady && (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center"
            style={{ background: "var(--bg-primary)" }}
          >
            <div className="flex flex-col items-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-jexxxus-pink/30 border-t-jexxxus-pink" />
              <div className="text-xs" style={{ color: "var(--text-faint)" }}>
                Preparing platforms…
              </div>
            </div>
          </div>
        )}
        {platforms.map((p) => (
          <PlatformView
            key={p.id}
            url={p.url}
            active={p.id === activePlatform}
            platformId={p.id}
            zoomFactor={getZoom(p.id)}
            loadEnabled={webviewsReady}
            appTheme={theme}
            webviewPreload={webviewPreload}
          />
        ))}
      </div>

      {terminalMounted && terminalOpen && (
        <div
          onMouseDown={handleResizeMouseDown}
          className={`shrink-0 transition-opacity hover:opacity-100 ${
            horizontalDock
              ? "h-1 w-full cursor-row-resize"
              : "h-full w-1 cursor-col-resize"
          } ${isDockDragging ? "opacity-40" : "opacity-70"}`}
          style={{
            order: slotOrders.resize,
            background: "var(--border-color)",
          }}
        >
          <div className="vhs-rainbow-strip h-full w-full opacity-60" />
        </div>
      )}
      {terminalMounted && (
        <div
          className="min-h-0 min-w-0 shrink-0 overflow-hidden"
          style={{
            order: slotOrders.terminal,
            background: "var(--bg-primary)",
            display: terminalOpen ? undefined : "none",
            ...(terminalOpen
              ? getTerminalShellStyle(terminalDock, terminalSize)
              : {}),
          }}
        >
          <TerminalPanel
            key="jexxxus-cli-terminal"
            open={terminalOpen}
            dock={terminalDock}
            panelSize={terminalSize}
            onDockChange={setTerminalDock}
            onDockDragStart={handleDockDragStart}
          />
        </div>
      )}

      <TerminalDockGuide
        dock={dockPreview ?? terminalDock}
        bounds={contentBounds}
        terminalSize={terminalSize}
        visible={isDockDragging && dockPreview !== null}
      />
    </div>
  );

  return (
    <div
      className="flex h-screen"
      style={{ background: "var(--bg-primary)", color: "var(--text-primary)" }}
    >
      <Sidebar
        activePlatform={activePlatform}
        onSelect={setActivePlatform}
        onTerminalToggle={handleTerminalToggle}
        terminalOpen={terminalOpen}
      />

      <div className="flex min-h-0 min-w-0 flex-1 basis-0 flex-col">
        <div
          className="title-bar-drag relative flex h-12 items-center justify-between border-b px-4"
          style={{
            background: "var(--bg-inset)",
            borderColor: "var(--border-color)",
          }}
        >
          <div
            className="font-extended relative z-10 text-xs"
            style={{ color: "var(--text-muted)" }}
          >
            {getPlatformById(activePlatform)?.label ?? activePlatform}
          </div>
          <div className="relative z-10 flex items-center gap-3">
            <UpdateIndicator />
            <ThemeToggle />
            <AccountMenu onLogout={() => setAuthenticated(false)} />
          </div>
        </div>

        {mainContent}
      </div>
    </div>
  );
}