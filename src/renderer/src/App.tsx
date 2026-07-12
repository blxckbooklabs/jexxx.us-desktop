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
      // dark is the default (no class needed — :root is dark)
    }
    // system: check OS preference
    if (theme === "system") {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (!prefersDark) {
        root.classList.add("light");
      }
    }
  }, [theme]);

  // Listen for OS theme changes when in system mode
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

  // Theme sync — listen for changes from webview cookie monitoring
  useEffect(() => {
    window.jexxxus.theme.get().then((t) => {
      if (t) setTheme(t);
    });
    window.jexxxus.theme.onChange((t) => {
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

  // Terminal resize drag handler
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
        <LoginScreen onAuthenticated={() => setAuthenticated(true)} />
      </>
    );
  }

  const platforms = window.jexxxus.platforms.list();
  const active = platforms.find((p) => p.id === activePlatform) ?? platforms[0];

  return (
    <div className="flex h-screen" style={{ background: "var(--bg-primary)", color: "var(--text-primary)" }}>
      {/* Sidebar — has its own local CRT/grain overlay */}
      <Sidebar
        activePlatform={activePlatform}
        onSelect={setActivePlatform}
        onTerminalToggle={() => setTerminalOpen(!terminalOpen)}
        terminalOpen={terminalOpen}
      />

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar with update indicator — local overlay only on the bar */}
        <div className="title-bar-drag relative flex items-center justify-between h-12 px-4 border-b" style={{ background: "var(--bg-inset)", borderColor: "var(--border-color)" }}>
          <div className="crt-overlay-local" />
          <div className="grain-overlay-local" />
          <div className="font-extended text-xs relative z-10" style={{ color: "var(--text-muted)" }}>
            {active?.label}
          </div>
          <div className="relative z-10 flex items-center gap-3">
            <UpdateIndicator />
            <ThemeToggle />
            <AccountMenu onLogout={() => setAuthenticated(false)} />
          </div>
        </div>

        {/* Platform webview + terminal panel — NO overlay on webview */}
        <div className="flex flex-1 min-h-0">
          <div className="flex-1 min-w-0">
            {active && <PlatformView key={active.id} url={active.url} />}
          </div>

          {/* Resizable terminal panel — has its own local overlay */}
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
