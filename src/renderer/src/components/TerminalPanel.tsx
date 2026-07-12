import { useEffect, useRef, useState, useCallback } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import type { TerminalDock } from "../../../shared/terminal-dock";
import { burstFit, waitForNonZeroSize } from "../lib/terminal-layout";

interface TerminalPanelProps {
  open: boolean;
  dock: TerminalDock;
  panelSize: number;
  onDockChange: (dock: TerminalDock) => void;
  onDockDragStart: () => void;
}

function blurWebviews(): void {
  document.querySelectorAll("webview").forEach((wv) => {
    (wv as HTMLElement).blur();
  });
}

const DockArrow = {
  left: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </svg>
  ),
  top: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 19V5" />
      <path d="M5 12l7-7 7 7" />
    </svg>
  ),
  bottom: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 5v14" />
      <path d="M19 12l-7 7-7-7" />
    </svg>
  ),
  right: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14" />
      <path d="M12 5l7 7-7 7" />
    </svg>
  ),
} as const;

const DOCK_OPTIONS: { id: TerminalDock; title: string }[] = [
  { id: "left", title: "Dock left" },
  { id: "top", title: "Dock top" },
  { id: "bottom", title: "Dock bottom" },
  { id: "right", title: "Dock right" },
];

const MIN_FIT_WIDTH = 80;
const MIN_FIT_HEIGHT = 40;

export default function TerminalPanel({
  open,
  dock,
  panelSize,
  onDockChange,
  onDockDragStart,
}: TerminalPanelProps) {
  const terminalContainerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const fitRafRef = useRef<number | null>(null);
  const layoutSyncTokenRef = useRef(0);
  const lastAppliedSizeRef = useRef({ cols: 0, rows: 0 });
  const openedRef = useRef(false);
  const spawnedRef = useRef(false);
  const openRef = useRef(open);
  const [running, setRunning] = useState(false);

  openRef.current = open;

  const focusTerminal = useCallback(() => {
    blurWebviews();
    window.jexxxus.terminal.setActive(true);
    window.jexxxus.terminal.focus();
    termRef.current?.focus();
  }, []);

  const fitTerminal = useCallback((force = false) => {
    const fitAddon = fitRef.current;
    const term = termRef.current;
    const container = terminalContainerRef.current;
    if (!fitAddon || !term || !container) return false;

    const { width, height } = container.getBoundingClientRect();
    if (width < MIN_FIT_WIDTH || height < MIN_FIT_HEIGHT) {
      return false;
    }

    try {
      fitAddon.fit();
      const { cols, rows } = term;
      if (
        !force &&
        cols === lastAppliedSizeRef.current.cols &&
        rows === lastAppliedSizeRef.current.rows
      ) {
        return true;
      }
      lastAppliedSizeRef.current = { cols, rows };
      window.jexxxus.terminal.resize(cols, rows);
      term.refresh(0, term.rows - 1);
      return true;
    } catch {
      return false;
    }
  }, []);

  const scheduleFit = useCallback(
    (force = false) => {
      if (fitRafRef.current !== null) {
        cancelAnimationFrame(fitRafRef.current);
      }
      fitRafRef.current = requestAnimationFrame(() => {
        fitRafRef.current = null;
        fitTerminal(force);
      });
    },
    [fitTerminal],
  );

  const syncLayout = useCallback(
    async (opts?: { focus?: boolean; force?: boolean }) => {
      const container = terminalContainerRef.current;
      const term = termRef.current;
      if (!container || !term || !open) return;

      const token = ++layoutSyncTokenRef.current;
      const sized = await waitForNonZeroSize(container);
      if (!sized || token !== layoutSyncTokenRef.current) return;

      if (!openedRef.current) {
        term.open(container);
        openedRef.current = true;
      }

      if (opts?.force) {
        lastAppliedSizeRef.current = { cols: 0, rows: 0 };
      }

      burstFit(() => {
        fitTerminal(opts?.force ?? false);
      });

      if (opts?.focus) {
        focusTerminal();
      }
    },
    [fitTerminal, focusTerminal, open],
  );

  const ensureSpawned = useCallback(async () => {
    const status = await window.jexxxus.terminal.isRunning();
    if (status.running) {
      setRunning(true);
      return;
    }
    if (spawnedRef.current) return;

    const result = await window.jexxxus.terminal.spawn();
    spawnedRef.current = true;
    if (result.success) {
      setRunning(true);
    } else {
      termRef.current?.write(
        `\r\n\x1b[31mFailed to start CLI:\x1b[0m ${result.error}\r\n`,
      );
    }
  }, []);

  useEffect(() => {
    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: "block",
      convertEol: true,
      fontSize: 13,
      fontFamily: "'SF Mono', 'Fira Code', 'Cascadia Code', monospace",
      theme: {
        background: "#0a0a0f",
        foreground: "#ffffff",
        cursor: "#ec4899",
        selectionBackground: "#ec489940",
        black: "#1a1a2e",
        red: "#ff0066",
        green: "#00ff87",
        yellow: "#ffd700",
        blue: "#00bfff",
        magenta: "#ec4899",
        cyan: "#00ffcc",
        white: "#e0e0e0",
        brightBlack: "#2a2a3e",
        brightRed: "#ff0066",
        brightGreen: "#00ff87",
        brightYellow: "#ffd700",
        brightBlue: "#00bfff",
        brightMagenta: "#ec4899",
        brightCyan: "#00ffcc",
        brightWhite: "#ffffff",
      },
      allowTransparency: false,
      scrollback: 5000,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    termRef.current = term;
    fitRef.current = fitAddon;

    const disposeData = window.jexxxus.terminal.onData((data: string) => {
      term.write(data);
    });

    const disposeExit = window.jexxxus.terminal.onExit(
      ({ code }: { code: number | null }) => {
        setRunning(false);
        spawnedRef.current = false;
        term.write(`\r\n[CLI exited with code ${code}]\r\n`);
      },
    );

    const disposeKey = term.onData((data) => {
      window.jexxxus.terminal.write(data);
    });

    const container = terminalContainerRef.current;
    const observer = new ResizeObserver(() => {
      if (openRef.current) scheduleFit();
    });

    if (container) {
      observer.observe(container);
      container.addEventListener("mousedown", focusTerminal);
    }

    return () => {
      layoutSyncTokenRef.current += 1;
      if (fitRafRef.current !== null) {
        cancelAnimationFrame(fitRafRef.current);
      }
      disposeKey.dispose();
      disposeData();
      disposeExit();
      observer.disconnect();
      container?.removeEventListener("mousedown", focusTerminal);
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
      openedRef.current = false;
      lastAppliedSizeRef.current = { cols: 0, rows: 0 };
      spawnedRef.current = false;
    };
  }, [focusTerminal, scheduleFit]);

  useEffect(() => {
    if (!open) return;

    void (async () => {
      await syncLayout({ focus: true, force: true });
      await ensureSpawned();
      await syncLayout({ force: true });
    })();
  }, [open, ensureSpawned, syncLayout]);

  useEffect(() => {
    if (!open) return;
    lastAppliedSizeRef.current = { cols: 0, rows: 0 };
    void syncLayout({ force: true });
  }, [panelSize, dock, open, syncLayout]);

  const handleHeaderMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    onDockDragStart();
  };

  const handleRestart = async () => {
    setRunning(false);
    spawnedRef.current = false;
    await window.jexxxus.terminal.kill();
    const result = await window.jexxxus.terminal.spawn();
    spawnedRef.current = true;
    if (result.success) {
      setRunning(true);
      await syncLayout({ focus: true, force: true });
    } else {
      termRef.current?.write(
        `\r\n\x1b[31mFailed to restart CLI:\x1b[0m ${result.error}\r\n`,
      );
    }
  };

  return (
    <div
      data-terminal-panel
      className="terminal-panel-host relative flex h-full w-full flex-col"
      style={{ background: "var(--bg-primary)" }}
    >
      <div
        className="relative z-20 flex shrink-0 cursor-grab items-center justify-between border-b px-3 py-2 active:cursor-grabbing"
        style={{ borderColor: "var(--border-color)" }}
        onMouseDown={handleHeaderMouseDown}
      >
        <div className="flex items-center gap-2">
          <span
            className="font-extended text-xs"
            style={{ color: "var(--text-muted)" }}
          >
            JEXXXUS CLI
          </span>
          {running && (
            <span className="flex items-center gap-1 text-[10px] text-green-400/60">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-400" />
              live
            </span>
          )}
          <span
            className="text-[10px] capitalize"
            style={{ color: "var(--text-faint)" }}
          >
            drag header to reposition · /reset clears session
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-0.5 rounded-full p-0.5"
            style={{ background: "var(--bg-inset)" }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {DOCK_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.title}
                onClick={() => onDockChange(opt.id)}
                className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  dock === opt.id
                    ? "bg-jexxxus-pink/25 text-jexxxus-pink"
                    : "text-white/40 hover:text-white/70"
                }`}
              >
                {DockArrow[opt.id]}
              </button>
            ))}
          </div>
          {!running && (
            <button
              type="button"
              onClick={() => void handleRestart()}
              className="cursor-pointer text-xs text-jexxxus-pink hover:underline"
            >
              Restart
            </button>
          )}
        </div>
      </div>

      <div
        ref={terminalContainerRef}
        className="terminal-xterm-host relative z-20 min-h-0 flex-1 overflow-hidden"
        onMouseDown={focusTerminal}
      />
    </div>
  );
}