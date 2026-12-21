import { useState, useRef, useEffect } from "react";
import JexxxusOrbLogo from "./JexxxusOrbLogo";

interface LoginScreenProps {
  onAuthenticated: () => void;
}

export default function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [userCode, setUserCode] = useState("");
  const [polling, setPolling] = useState(false);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPollTimers = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => () => clearPollTimers(), []);

  const handleLogin = async () => {
    clearPollTimers();
    setLoading(true);
    setError("");

    try {
      const startResult = (await window.jexxxus.auth.deviceStart()) as {
        success: boolean;
        userCode?: string;
        error?: string;
      };

      if (!startResult.success || !startResult.userCode) {
        setError(startResult.error ?? "Failed to start auth");
        setLoading(false);
        return;
      }

      setUserCode(startResult.userCode);
      setPolling(true);
      setLoading(false);

      const authUrl = `https://secure.jexxx.us/auth/cli?code=${startResult.userCode}`;
      await window.jexxxus.shell.openExternal(authUrl);

      pollIntervalRef.current = setInterval(async () => {
        const pollResult = (await window.jexxxus.auth.devicePoll(
          startResult.userCode!,
        )) as {
          success: boolean;
          status?: string;
          authenticated?: boolean;
          error?: string;
        };

        if (!pollResult.success) {
          clearPollTimers();
          setPolling(false);
          setError(pollResult.error ?? "Authentication failed");
          return;
        }

        if (pollResult.status === "consumed" && pollResult.authenticated) {
          clearPollTimers();
          setPolling(false);
          onAuthenticated();
        } else if (
          pollResult.status === "expired" ||
          pollResult.status === "denied"
        ) {
          clearPollTimers();
          setPolling(false);
          setError(
            pollResult.status === "expired"
              ? "Code expired. Try again."
              : "Authentication denied.",
          );
        }
      }, 2000);

      timeoutRef.current = setTimeout(() => {
        clearPollTimers();
        setPolling(false);
        setError("Authentication timed out. Try again.");
      }, 5 * 60 * 1000);
    } catch (err) {
      clearPollTimers();
      setError(String(err));
      setLoading(false);
      setPolling(false);
    }
  };

  return (
    <div className="flex h-screen flex-col items-center justify-center px-6 relative" style={{ background: "var(--bg-primary)" }}>
      <div className="pointer-events-none absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-jexxxus-pink/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-1/4 right-1/4 h-80 w-80 rounded-full bg-purple-600/10 blur-[100px]" />

      <div className="relative z-10 flex flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-3">
          <JexxxusOrbLogo size="lg" className="mb-2" />
          <h1 className="font-extended text-3xl md:text-4xl" style={{ color: "var(--text-primary)" }}>
            <span>JEXXXUS</span>{" "}
            <span className="text-jexxxus-pink">| Desktop</span>
          </h1>
          <p className="text-xs text-white/40 tracking-wide">
            Your life, your vault; your memories, secured.
          </p>
        </div>

        <div className="vhs-rainbow-strip h-0.5 w-32 rounded-full opacity-60" />

        {!polling && !error && (
          <button
            onClick={handleLogin}
            disabled={loading}
            className="rounded-full bg-jexxxus-pink px-8 py-3 text-sm font-medium text-white shadow-lg shadow-jexxxus-pink/30 transition-all hover:scale-105 hover:bg-jexxxus-pink/90 active:scale-95 disabled:opacity-50"
          >
            {loading ? "Starting…" : "Sign in with JEXXXUS"}
          </button>
        )}

        {polling && (
          <div className="flex flex-col items-center gap-4 rounded-2xl border px-8 py-6" style={{ background: "var(--bg-surface)", borderColor: "var(--border-color)" }}>
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
              Enter this code on the JEXXXUS secure page:
            </div>
            <div className="rounded-lg px-6 py-3 text-2xl font-bold tracking-[0.3em] text-jexxxus-pink" style={{ background: "var(--bg-primary)" }}>
              {userCode}
            </div>
            <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-faint)" }}>
              <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Waiting for approval…
            </div>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-lg bg-red-500/10 px-4 py-2 text-xs text-red-400">
              {error}
            </div>
            <button
              onClick={() => {
                setError("");
                setUserCode("");
              }}
              className="rounded-full bg-jexxxus-pink px-6 py-2 text-sm font-medium text-white hover:bg-jexxxus-pink/90"
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}