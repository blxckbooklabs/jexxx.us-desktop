import { useState, useEffect, useRef, useCallback } from "react";
import Sidebar from "./components/Sidebar";
import UpdateIndicator from "./components/UpdateIndicator";
import PlatformView from "./components/PlatformView";
import TerminalPanel from "./components/TerminalPanel";
import LoginScreen from "./components/LoginScreen";

const TERMINAL_MIN = 300;
const TERMINAL_MAX = 900;
const TERMINAL_DEFAULT = 480;

export default function App() {
  const [activePlatform, setActivePlatform] = useState<string>("blxckbook");
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [terminalWidth, setTerminalWidth] = useState(TERMINAL_DEFAULT);
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const draggingRef = useRef(false);

  useEffect(() => {
    // Check for existing session on launch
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
      // Terminal is on the right side — width = window.innerWidth - e.clientX
      const newWidth = window.innerWidth - e.clientX;
      setTerminalWidth(
        Math.max(TERMINAL_MIN, Math.min(TERMINAL_MAX, newWidth)),
      );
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
      <div className="flex h-screen items-center justify-center bg-[#0a0a0f]">
        <div className="text-jexxxus-pink text-sm animate-pulse">Loading JEXXXUS…</div>
      </div>
    );
  }

  if (!authenticated) {
    return <LoginScreen onAuthenticated={() => setAuthenticated(true)} />;
  }

  const platforms = window.jexxxus.platforms.list();
  const active = platforms.find((p) => p.id === activePlatform) ?? platforms[0];

  return (
    <div className="flex h-screen bg-[#0a0a0f] text-white">
      {/* Sidebar */}
      <Sidebar
        activePlatform={activePlatform}
        onSelect={setActivePlatform}
        onTerminalToggle={() => setTerminalOpen(!terminalOpen)}
        terminalOpen={terminalOpen}
      />

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top bar with update indicator */}
        <div className="title-bar-drag flex items-center justify-between h-12 px-4 border-b border-jexxxus-border bg-[#0d0d15]">
          <div className="text-xs text-white/60 font-medium tracking-wide">
            {active?.label}
          </div>
          <UpdateIndicator />
        </div>

        {/* Platform webview + terminal panel */}
        <div className="flex flex-1 min-h-0">
          <div className="flex-1 min-w-0">
            {active && <PlatformView key={active.id} url={active.url} />}
          </div>

          {/* Resizable terminal panel */}
          {terminalOpen && (
            <>
              {/* Drag handle */}
              <div
                onMouseDown={handleMouseDown}
                className="w-1 cursor-col-resize bg-jexxxus-border hover:bg-jexxxus-pink/40 transition-colors shrink-0"
              />
              <div
                style={{ width: `${terminalWidth}px` }}
                className="border-l border-jexxxus-border bg-[#0a0a0f] shrink-0"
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
