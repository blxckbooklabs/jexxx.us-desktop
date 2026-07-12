import { useState, useEffect, useRef, useCallback } from "react";
import Sidebar from "./components/Sidebar";
import UpdateIndicator from "./components/UpdateIndicator";
import ThemeToggle from "./components/ThemeToggle";
import AccountMenu from "./components/AccountMenu";
import PlatformView from "./components/PlatformView";
import TerminalPanel from "./components/TerminalPanel";
import LoginScreen from "./components/LoginScreen";

const TERMINAL_MIN = 300;
const TERMINAL_MAX = 900;
const TERMINAL_DEFAULT = 480;

type Theme = "light" | "dark" | "system";

export default function App() {
  const [activePlatform, setActivePlatform] = useState<string>("blxckbook");
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [terminalWidth, setTerminalWidth] = useState(TERMINAL_DEFAULT);
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [theme, setTheme] = useState<Theme>("system");
  const draggingRef = useRef(false);

  // Apply theme to document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    if (theme === "light") {
      root.classList.add("light");
    } else if (theme === "dark") {
      // dark is the default (no class needed)
    }
    if (theme === "system") {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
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

  const handleMouseDown = useCallback(() => {
    draggingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const newWidth = window.innerWidth - e.clientX;
      setTerminalWidth(Math.max(TERMINAL_MIN, Math.min(TERMINAL_MAX, newWidth)));
    };
    const handleMouseUp = () => {
      if (draggingRef.current) {
        draggingRef.current = false;
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
    };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  // Browser keyboard shortcuts — only when NOT typing in the terminal
  useEffect(() => {
    if (!authenticated) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.getAttribute("contenteditable") === "true";

      // Find the webview inside the currently-active platform wrapper
      const getActiveWebview = (): any => {
        try {
          const wrapper = document.querySelector(`[data-platform-id="${activePlatform}"]`);
          if (!wrapper) return null;
          return wrapper.querySelector("webview");
        } catch {
          return null;
        }
      };

      // Cmd+R / Ctrl+R — reload active webview
      if ((e.metaKey || e.ctrlKey) && e.key === "r") {
        e.preventDefault();
        getActiveWebview()?.reload?.();
        return;
      }

      // Cmd+[ — back
      if (e.metaKey && e.key === "[") {
        e.preventDefault();
        getActiveWebview()?.goBack?.();
        return;
      }
      // Cmd+] — forward
      if (e.metaKey && e.key === "]") {
        e.preventDefault();
        getActiveWebview()?.goForward?.();
        return;
      }

      // Cmd+Left / Cmd+Right — back / forward (when not typing)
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
  }, [authenticated, activePlatform]);

  if (authChecking) {
    return (
      <div className="flex h-screen items-center justify-center" style={{ background: "var(--bg-primary)" }}>
        <div className="crt-overlay" />
        <div className="grain-overlay" />
        <div className="font-extended text-sm animate-pulse relative z-10" style={{ color: "var(--text-primary)" }}>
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
            // Cookies are already set by the time this fires (in pollDeviceAuth)
            setAuthenticated(true);
          }}
        />
      </>
    );
  }

  const platforms = window.jexxxus.platforms.list();

  // Track auth to trigger webview reload
  const prevAuthenticated = useRef(authenticated);
  useEffect(() => {
    if (!prevAuthenticated.current && authenticated) {
      // Auth just succeeded — reload all webviews to pick up cookies
      setTimeout(() => {
        const webviews = document.querySelectorAll("webview");
        webviews.forEach((wv) => (wv as any).reload && (wv as any).reload());
      }, 500);
    }
    prevAuthenticated.current = authenticated;
  }, [authenticated]);

  return (
    <div className="flex h-screen" style={{ background: "var(--bg-primary)", color: "var(--text-primary)" }}>
      <Sidebar
        activePlatform={activePlatform}
        onSelect={setActivePlatform}
        onTerminalToggle={() => setTerminalOpen(!terminalOpen)}
        terminalOpen={terminalOpen}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <div className="title-bar-drag relative flex items-center justify-between h-12 px-4 border-b" style={{ background: "var(--bg-inset)", borderColor: "var(--border-color)" }}>
          <div className="font-extended text-xs relative z-10" style={{ color: "var(--text-muted)" }}>
            {platforms.find((p) => p.id === activePlatform)?.label}
          </div>
          <div className="relative z-10 flex items-center gap-3">
            <UpdateIndicator />
            <ThemeToggle />
            <AccountMenu onLogout={() => setAuthenticated(false)} />
          </div>
        </div>

        <div className="flex flex-1 min-h-0 relative">
          {/* ALL webviews rendered simultaneously — inactive hidden via CSS.
              This preserves navigation state when switching tabs. */}
          <div className="flex-1 min-w-0 absolute inset-0">
            {platforms.map((p) => (
              <PlatformView
                key={p.id}
                url={p.url}
                active={p.id === activePlatform}
                platformId={p.id}
              />
            ))}
          </div>

          {terminalOpen && (
            <>
              <div
                onMouseDown={handleMouseDown}
                className="w-1 cursor-col-resize hover:bg-jexxxus-pink/40 transition-colors shrink-0"
                style={{ background: "var(--border-color)" }}
              />
              <div
                style={{ width: `${terminalWidth}px`, background: "var(--bg-primary)" }}
                className="border-l shrink-0"
              >
                <TerminalPanel />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
