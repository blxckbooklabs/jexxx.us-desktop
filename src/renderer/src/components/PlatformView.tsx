import { useRef, useEffect, useState } from "react";

interface PlatformViewProps {
  url: string;
}

export default function PlatformView({ url }: PlatformViewProps) {
  const webviewRef = useRef<HTMLElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
  }, [url]);

  useEffect(() => {
    const webview = webviewRef.current;
    if (!webview) return;

    const handleFinishLoad = () => {
      setLoading(false);
      setError(null);
    };

    const handleFailLoad = (_e: unknown) => {
      // did-fail-load fires for sub-resources too; only show error if
      // the main frame failed (isMainFrame = true)
      const event = _e as { isMainFrame?: boolean; errorDescription?: string };
      if (event?.isMainFrame) {
        setLoading(false);
        setError(event.errorDescription ?? "Failed to load");
      }
    };

    const handleDidStartLoading = () => {
      setLoading(true);
    };

    // Electron webview events — must use addEventListener, not React props
    webview.addEventListener("did-finish-load", handleFinishLoad);
    webview.addEventListener("did-fail-load", handleFailLoad);
    webview.addEventListener("did-start-loading", handleDidStartLoading);

    return () => {
      webview.removeEventListener("did-finish-load", handleFinishLoad);
      webview.removeEventListener("did-fail-load", handleFailLoad);
      webview.removeEventListener("did-start-loading", handleDidStartLoading);
    };
  }, [url]);

  return (
    <div className="relative h-full w-full bg-[#0a0a0f]">
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0a0a0f]">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-jexxxus-pink/30 border-t-jexxxus-pink" />
            <div className="text-xs text-white/40">Loading…</div>
          </div>
        </div>
      )}
      {error && !loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0a0a0f]">
          <div className="flex flex-col items-center gap-3">
            <div className="text-sm text-red-400/80">Failed to load page</div>
            <div className="text-xs text-white/30">{error}</div>
            <button
              onClick={() => {
                setLoading(true);
                setError(null);
                (webviewRef.current as any)?.reload?.();
              }}
              className="mt-2 rounded-full bg-jexxxus-pink/15 px-4 py-1.5 text-xs text-jexxxus-pink hover:bg-jexxxus-pink/25"
            >
              Retry
            </button>
          </div>
        </div>
      )}
      <webview
        ref={webviewRef as any}
        src={url}
        className="h-full w-full"
        allowpopups={"true" as any}
        webpreferences={"allowRunningInsecureContent=true,contextIsolation=true" as any}
      />
    </div>
  );
}
