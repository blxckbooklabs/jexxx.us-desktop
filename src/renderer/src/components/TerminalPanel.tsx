import { useEffect, useRef, useState, useCallback } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import type { TerminalDock } from "../../../shared/terminal-dock";

interface TerminalPanelProps {
  dock: TerminalDock;
  panelSize: number;
  onDockDragStart?: () => void;
  onDockDragEnd?: (clientX: number, clientY: number) => void;
  dockPreview?: TerminalDock | null;
}

function blurWebviews(): void {
  document.querySelectorAll("webview").forEach((wv) => {
    (wv as HTMLElement).blur();
  });
}

export default function TerminalPanel({
  dock,
  panelSize,
  onDockDragStart,
  onDockDragEnd,
  dockPreview,
}: TerminalPanelProps) {
  const terminalContainerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const [running, setRunning] = useState(false);
  const [restartCount, setRestartCount] = useState(0);

  const fitTerminal = useCallback(() => {
    const fitAddon = fitRef.current;
    const term = termRef.current;
    if (!fitAddon || !term) return;
    try {
      fitAddon.fit();
      window.jexxxus.terminal.resize(term.cols, term.rows);
    } catch {
      /* container may not have dimensions yet */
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
      allowTransparency: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    termRef.current = term;
    fitRef.current = fitAddon;

    if (terminalContainerRef.current) {
      term.open(terminalContainerRef.current);
    }

    blurWebviews();
    window.jexxxus.terminal.focus();
    term.focus();

    requestAnimationFrame(() => {
      fitTerminal();
      term.focus();
    });

    window.jexxxus.terminal.spawn().then((result) => {
      if (result.success) {
        setRunning(true);
        requestAnimationFrame(() => {
          fitTerminal();
          term.focus();
        });
      } else {
        term.write(
          `\r\n\x1b[31mFailed to start CLI:\x1b[0m ${result.error}\r\n`,
        );
      }
    });

    const disposeData = window.jexxxus.terminal.onData((data: string) => {
      term.write(data);
    });

    const disposeExit = window.jexxxus.terminal.onExit(
      ({ code }: { code: number | null }) => {
        setRunning(false);
        term.write(`\r\n[CLI exited with code ${code}]\r\n`);
      },
    );

    const disposeKey = term.onData((data) => {
      window.jexxxus.terminal.write(data);
    });

    term.attachCustomKeyEventHandler((event) => {
      if (event.type === "keydown") {
        blurWebviews();
        window.jexxxus.terminal.focus();
      }
      return true;
    });

    const observer = new ResizeObserver(() => {
      requestAnimationFrame(fitTerminal);
    });

    if (terminalContainerRef.current) {
      observer.observe(terminalContainerRef.current);
    }
    if (panelRef.current) {
      observer.observe(panelRef.current);
    }

    const panel = panelRef.current;
    const refocus = () => {
      blurWebviews();
      window.jexxxus.terminal.focus();
      term.focus();
    };
    panel?.addEventListener("mousedown", refocus);

    return () => {
      disposeKey.dispose();
      disposeData();
      disposeExit();
      observer.disconnect();
      panel?.removeEventListener("mousedown", refocus);
      window.jexxxus.terminal.kill();
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
  }, [restartCount, fitTerminal]);

  useEffect(() => {
    requestAnimationFrame(fitTerminal);
  }, [panelSize, dock, fitTerminal]);

  const handleHeaderMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    onDockDragStart?.();
  };

  const handleHeaderMouseUp = (e: React.MouseEvent) => {
    onDockDragEnd?.(e.clientX, e.clientY);
  };

  const handleRestart = () => {
    setRestartCount((c) => c + 1);
    setRunning(false);
  };

  const dockLabel =
    dockPreview && dockPreview !== dock
      ? `→ ${dockPreview}`
      : "drag to reposition";

  return (
    <div
      ref={panelRef}
      data-terminal-panel
      className="relative flex h-full w-full flex-col"
      style={{ background: "var(--bg-primary)" }}
    >
      <div className="crt-overlay-local" />
      <div className="grain-overlay-local" />

      <div
        className="relative z-10 flex cursor-grab items-center justify-between border-b px-3 py-2 active:cursor-grabbing"
        style={{ borderColor: "var(--border-color)" }}
        onMouseDown={handleHeaderMouseDown}
        onMouseUp={handleHeaderMouseUp}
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
            {dockLabel}
          </span>
        </div>
        {!running && (
          <button
            onClick={handleRestart}
            className="cursor-pointer text-xs text-jexxxus-pink hover:underline"
          >
            Restart
          </button>
        )}
      </div>

      <div
        ref={terminalContainerRef}
        className="relative z-10 min-h-0 flex-1 overflow-hidden"
        onMouseDown={() => {
          blurWebviews();
          window.jexxxus.terminal.focus();
          termRef.current?.focus();
        }}
      />
    </div>
  );
}