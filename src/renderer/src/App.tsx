import { useState, useEffect, useRef, useCallback } from "react";
import Sidebar from "./components/Sidebar";
import UpdateIndicator from "./components/UpdateIndicator";
import ThemeToggle from "./components/ThemeToggle";
import AccountMenu from "./components/AccountMenu";
import PlatformView from "./components/PlatformView";
import TerminalPanel from "./components/TerminalPanel";
import LoginScreen from "./components/LoginScreen";
import {
  type TerminalDock,
  TERMINAL_SIZE_MIN,
  TERMINAL_SIZE_MAX,
  TERMINAL_SIZE_DEFAULT,
  isHorizontalDock,
  nearestDock,
} from "../../shared/terminal-dock";

type Theme = "light" | "dark" | "system";

const TERMINAL_DOCK_KEY = "jexxxus-terminal-dock";
const TERMINAL_SIZE_KEY = "jexxxus-terminal-size";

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
  const [activePlatform, setActivePlatform] = useState<string>("blxckbook");
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [terminalDock, setTerminalDock] = useState<TerminalDock>(loadTerminalDock);
  const [terminalSize, setTerminalSize] = useState(loadTerminalSize);
  const [dockPreview, setDockPreview] = useState<TerminalDock | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [theme, setTheme] = useState<Theme>("system");
  const resizingRef = useRef(false);
  const dockDraggingRef = useRef(false);
  const dockDragPosRef = useRef({ x: 0, y: 0 });
  const platformAreaRef = useRef<HTMLDivElement>(null);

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
  }, [theme]);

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
    document.body.style.userSelect = "none";
    document.body.style.cursor = "grabbing";
  }, []);

  useEffect(() => {
    window.jexxxus.terminal.setActive(terminalOpen);
    if (terminalOpen) {
      document.querySelectorAll("webview").forEach((wv) => {
        (wv as HTMLElement).blur();
      });
      window.jexxxus.terminal.focus();
    }
  }, [terminalOpen]);

  useEffect(() => {
    const area = platformAreaRef.current;
    if (!area) return;

    const syncActiveWebview = () => {
      const activeWrapper = area.querySelector(
        `[data-platform-id="${activePlatform}"]`,
      );
      const webview = activeWrapper?.querySelector("webview") as
        | (HTMLElement & { style: CSSStyleDeclaration })
        | null;
      if (!activeWrapper || !webview) return;
      const { width, height } = area.getBoundingClientRect();
      const w = Math.floor(width);
      const h = Math.floor(height);
      if (w > 0 && h > 0) {
        webview.style.width = `${w}px`;
        webview.style.height = `${h}px`;
      }
    };

    syncActiveWebview();
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(syncActiveWebview);
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, [activePlatform, terminalOpen, terminalDock, terminalSize]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (dockDraggingRef.current) {
        dockDragPosRef.current = { x: e.clientX, y: e.clientY };
        setDockPreview(
          nearestDock(
            e.clientX,
            e.clientY,
            window.innerWidth,
            window.innerHeight,
          ),
        );
        return;
      }

      if (!resizingRef.current) return;

      if (isHorizontalDock(terminalDock)) {
        const fromTop = e.clientY;
        const fromBottom = window.innerHeight - e.clientY;
        const next =
          terminalDock === "top" ? fromTop : fromBottom;
        setTerminalSize(clampTerminalSize(next));
      } else {
        const fromLeft = e.clientX;
        const fromRight = window.innerWidth - e.clientX;
        const next =
          terminalDock === "left" ? fromLeft : fromRight;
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
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        const { x, y } = dockDragPosRef.current;
        setTerminalDock(
          nearestDock(x, y, window.innerWidth, window.innerHeight),
        );
        setDockPreview(null);
        window.jexxxus.terminal.focus();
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

      if (terminalOpen && inTerminal) return;

      const getActiveWebview = (): any => {
        try {
          const wrapper = document.querySelector(
            `[data-platform-id="${activePlatform}"]`,
          );
          if (!wrapper) return null;
          return wrapper.querySelector("webview");
        } catch {
          return null;
        }
      };

      if ((e.metaKey || e.ctrlKey) && e.key === "r") {
        e.preventDefault();
        getActiveWebview()?.reload?.();
        return;
      }

      if (e.metaKey && e.key === "[") {
        e.preventDefault();
        getActiveWebview()?.goBack?.();
        return;
      }
      if (e.metaKey && e.key === "]") {
        e.preventDefault();
        getActiveWebview()?.goForward?.();
        return;
      }

      if (e.metaKey && e.key === "ArrowLeft" && !isTyping) {
        e.preventDefault();
        getActiveWebview()?.goBack?.();
        return;
      }
      if (e.metaKey && e.key === "ArrowRight" && !isTyping) {
        e.preventDefault();
        getActiveWebview()?.goForward?.();
        return;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [authenticated, activePlatform, terminalOpen]);

  const prevAuthenticated = useRef(authenticated);
  useEffect(() => {
    if (!prevAuthenticated.current && authenticated) {
      setTimeout(() => {
        const webviews = document.querySelectorAll("webview");
        webviews.forEach((wv) => (wv as any).reload && (wv as any).reload());
      }, 500);
    }
    prevAuthenticated.current = authenticated;
  }, [authenticated]);

  const renderTerminalSection = () => {
    if (!terminalOpen) return null;

    const isHorizontal = isHorizontalDock(terminalDock);
    const resizeHandle = (
      <div
        onMouseDown={handleResizeMouseDown}
        className={`shrink-0 transition-colors hover:bg-jexxxus-pink/40 ${
          isHorizontal
            ? "h-1 cursor-row-resize"
            : "w-1 cursor-col-resize"
        }`}
        style={{ background: "var(--border-color)" }}
      />
    );

    const borderClass =
      terminalDock === "left"
        ? "border-r"
        : terminalDock === "right"
          ? "border-l"
          : terminalDock === "top"
            ? "border-b"
            : "border-t";

    const terminalShell = (
      <div
        className={`shrink-0 overflow-hidden ${isHorizontal ? "w-full" : "h-full"} ${borderClass}`}
        style={{
          ...(isHorizontal
            ? { height: `${terminalSize}px` }
            : { width: `${terminalSize}px` }),
          background: "var(--bg-primary)",
          borderColor: "var(--border-color)",
        }}
      >
        <TerminalPanel
          dock={terminalDock}
          panelSize={terminalSize}
          onDockChange={setTerminalDock}
          onDockDragStart={handleDockDragStart}
          dockPreview={dockPreview}
        />
      </div>
    );

    if (terminalDock === "top") {
      return (
        <>
          {terminalShell}
          {resizeHandle}
        </>
      );
    }
    if (terminalDock === "bottom") {
      return (
        <>
          {resizeHandle}
          {terminalShell}
        </>
      );
    }
    if (terminalDock === "left") {
      return (
        <>
          {terminalShell}
          {resizeHandle}
        </>
      );
    }
    return (
      <>
        {resizeHandle}
        {terminalShell}
      </>
    );
  };

  if (authChecking) {
    return (
      <div
        className="flex h-screen items-center justify-center"
        style={{ background: "var(--bg-primary)" }}
      >
        <div className="crt-overlay" />
        <div className="grain-overlay" />
        <div
          className="font-extended text-sm animate-pulse relative z-10"
          style={{ color: "var(--text-primary)" }}
        >
          JEXXXUS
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

  const platforms = window.jexxxus.platforms.list();
  const horizontalDock = isHorizontalDock(terminalDock);

  const platformArea = (
    <div
      ref={platformAreaRef}
      className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
    >
      {platforms.map((p) => (
        <PlatformView
          key={p.id}
          url={p.url}
          active={p.id === activePlatform}
          platformId={p.id}
          terminalOpen={terminalOpen}
        />
      ))}
    </div>
  );

  const mainContent = (
    <div
      className={`flex min-h-0 min-w-0 flex-1 ${
        horizontalDock ? "flex-col" : "flex-row"
      }`}
    >
      {terminalDock === "top" && renderTerminalSection()}
      {terminalDock === "left" && renderTerminalSection()}

      {platformArea}

      {terminalDock === "right" && renderTerminalSection()}
      {terminalDock === "bottom" && renderTerminalSection()}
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
        onTerminalToggle={() => setTerminalOpen(!terminalOpen)}
        terminalOpen={terminalOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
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
            {platforms.find((p) => p.id === activePlatform)?.label}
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