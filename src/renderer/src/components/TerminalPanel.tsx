import { useState, useEffect, useRef } from "react";

export default function TerminalPanel() {
  const [output, setOutput] = useState<string>("");
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);
  const [spawned, setSpawned] = useState(false);

  // Kill PTY on unmount
  useEffect(() => () => {
    window.jexxxus.terminal.kill();
  }, []);

  useEffect(() => {
    if (spawned) return;
    setSpawned(true);

    window.jexxxus.terminal.spawn().then((result) => {
      if (result.success) setRunning(true);
    });

    window.jexxxus.terminal.onData((data) => {
      setOutput((prev) => prev + data);
    });

    window.jexxxus.terminal.onExit(() => {
      setRunning(false);
      setOutput((prev) => prev + "\n\r[CLI exited]\n\r");
      setSpawned(false); // allow re-spawn after exit
    });
  }, [spawned]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      window.jexxxus.terminal.write(input + "\r");
      setInput("");
    }
  };

  const handleRestart = () => {
    window.jexxxus.terminal.kill();
    setSpawned(false);
    setOutput("");
  };

  return (
    <div className="relative flex h-full flex-col" style={{ background: "var(--bg-primary)" }}>
      <div className="crt-overlay-local" />
      <div className="grain-overlay-local" />

      {/* Terminal header */}
      <div className="relative z-10 flex items-center justify-between border-b px-3 py-2" style={{ borderColor: "var(--border-color)" }}>
        <div className="flex items-center gap-2">
          <span className="font-extended text-xs" style={{ color: "var(--text-muted)" }}>JEXXXUS CLI</span>
          {running && (
            <span className="flex items-center gap-1 text-[10px] text-green-400/60">
              <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
              live
            </span>
          )}
        </div>
        {!running && (
          <button
            onClick={handleRestart}
            className="text-xs text-jexxxus-pink hover:underline"
          >
            Restart
          </button>
        )}
      </div>

      {/* Terminal output */}
      <div
        ref={outputRef}
        className="terminal-output relative z-10 flex-1 overflow-y-auto px-3 py-2"
        style={{ color: "var(--text-primary)" }}
      >
        {output ? (
          <pre className="whitespace-pre-wrap">{output}</pre>
        ) : (
          <span style={{ color: "var(--text-faint)" }}>Starting JEXXXUS CLI…</span>
        )}
      </div>

      {/* Input line */}
      <div className="relative z-10 flex items-center border-t px-3 py-2" style={{ borderColor: "var(--border-color)" }}>
        <span className="mr-2 text-xs text-jexxxus-pink">❯</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!running}
          className={`flex-1 bg-transparent text-xs outline-none disabled:opacity-30 placeholder:text-white/30 dark:placeholder:text-white/30 light:placeholder:text-black/30`}
          style={{ color: "var(--text-primary)" }}
          placeholder={running ? "Type a command…" : "CLI not running"}
          autoFocus
        />
      </div>
    </div>
  );
}
