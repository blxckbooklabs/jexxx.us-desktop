import { useState, useEffect, useRef } from "react";

export default function TerminalPanel() {
  const [output, setOutput] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Spawn CLI on mount
    window.jexxxus.terminal.spawn().then((result) => {
      if (result.success) setRunning(true);
    });

    // Listen for output
    window.jexxxus.terminal.onData((data) => {
      setOutput((prev) => [...prev, data]);
    });

    window.jexxxus.terminal.onExit(() => {
      setRunning(false);
      setOutput((prev) => [...prev, "\n\r[CLI exited]\n\r"]);
    });
  }, []);

  useEffect(() => {
    // Auto-scroll to bottom
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const line = input + "\n";
      window.jexxxus.terminal.write(line);
      setInput("");
    }
  };

  const handleRestart = () => {
    setOutput([]);
    window.jexxxus.terminal.spawn().then((result) => {
      if (result.success) setRunning(true);
    });
  };

  return (
    <div className="flex h-full flex-col bg-[#0a0a0f]">
      {/* Terminal header */}
      <div className="flex items-center justify-between border-b border-jexxxus-border px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full bg-red-500/60" />
            <div className="h-2.5 w-2.5 rounded-full bg-yellow-500/60" />
            <div className="h-2.5 w-2.5 rounded-full bg-green-500/60" />
          </div>
          <span className="ml-2 text-xs font-medium text-white/60">JEXXXUS CLI</span>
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
        className="terminal-output flex-1 overflow-y-auto px-3 py-2 text-white/80"
      >
        {output.join("")}
        {output.length === 0 && (
          <span className="text-white/30">Starting JEXXXUS CLI…</span>
        )}
      </div>

      {/* Input line */}
      <div className="flex items-center border-t border-jexxxus-border px-3 py-2">
        <span className="mr-2 text-xs text-jexxxus-pink">❯</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!running}
          className="flex-1 bg-transparent text-xs text-white/80 outline-none placeholder:text-white/20 disabled:opacity-30"
          placeholder={running ? "Type a command…" : "CLI not running"}
          autoFocus
        />
      </div>
    </div>
  );
}
