import { useState } from "react";

interface LoginScreenProps {
  onAuthenticated: () => void;
}

export default function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [userCode, setUserCode] = useState("");
  const [polling, setPolling] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    setError("");

    try {
      // Generate a PKCE code challenge (simplified — real PKCE would use crypto)
      const codeChallenge = crypto.randomUUID().replace(/-/g, "");

      const startResult = (await window.jexxxus.auth.deviceStart(
        codeChallenge,
      )) as { success: boolean; userCode?: string; error?: string };

      if (!startResult.success || !startResult.userCode) {
        setError(startResult.error ?? "Failed to start auth");
        setLoading(false);
        return;
      }

      setUserCode(startResult.userCode);
      setPolling(true);

      // Open secure.jexxx.us in default browser for user to enter code
      window.open(
        `https://secure.jexxx.us/auth/cli?code=${startResult.userCode}`,
        "_blank",
      );

      // Poll for approval
      const pollInterval = setInterval(async () => {
        const pollResult = (await window.jexxxus.auth.devicePoll(
          startResult.userCode!,
        )) as {
          success: boolean;
          status?: string;
          token?: string;
          error?: string;
        };

        if (pollResult.status === "approved" && pollResult.token) {
          clearInterval(pollInterval);
          setPolling(false);
          onAuthenticated();
        } else if (pollResult.status === "expired" || pollResult.status === "denied") {
          clearInterval(pollInterval);
          setPolling(false);
          setError(
            pollResult.status === "expired"
              ? "Code expired. Try again."
              : "Authentication denied.",
          );
        }
      }, 2000);

      // Timeout after 5 minutes
      setTimeout(() => {
        clearInterval(pollInterval);
        setPolling(false);
        setError("Authentication timed out. Try again.");
      }, 5 * 60 * 1000);
    } catch (err) {
      setError(String(err));
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen flex-col items-center justify-center bg-[#0a0a0f] px-6">
      {/* Background glow */}
      <div className="pointer-events-none absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-jexxxus-pink/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-1/4 right-1/4 h-80 w-80 rounded-full bg-purple-600/10 blur-[100px]" />

      <div className="relative z-10 flex flex-col items-center gap-8">
        {/* Logo */}
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-jexxxus-pink to-purple-600 text-lg font-bold text-white shadow-xl shadow-jexxxus-pink/30">
            JX
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-wide text-white">
              <span>JEXXXUS</span>{" "}
              <span className="text-jexxxus-pink">| Desktop</span>
            </h1>
            <p className="mt-1 text-xs text-white/40">
              Your life, your vault; your memories, secured.
            </p>
          </div>
        </div>

        {/* Auth state */}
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
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-jexxxus-border bg-jexxxus-surface px-8 py-6">
            <div className="text-xs text-white/60">
              Enter this code on the JEXXXUS secure page:
            </div>
            <div className="rounded-lg bg-jexxxus-bg px-6 py-3 text-2xl font-bold tracking-[0.3em] text-jexxxus-pink">
              {userCode}
            </div>
            <div className="flex items-center gap-2 text-xs text-white/40">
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
