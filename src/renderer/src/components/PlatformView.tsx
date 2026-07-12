import { useRef, useEffect, useState } from "react";

interface PlatformViewProps {
  url: string;
  active: boolean;
  platformId: string;
}

function syncWebviewSize(
  container: HTMLElement,
  webview: HTMLElement & { style: CSSStyleDeclaration },
): void {
  const { width, height } = container.getBoundingClientRect();
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (w > 0 && h > 0) {
    webview.style.width = `${w}px`;
    webview.style.height = `${h}px`;
  }
}

export default function PlatformView({
  url,
  active,
  platformId,
}: PlatformViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const webviewRef = useRef<HTMLElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    const webview = webviewRef.current;
    if (!webview) return;

    const handleFinishLoad = () => {
      setLoading(false);
      setError(null);
      setHasLoaded(true);
      if (containerRef.current) {
        syncWebviewSize(containerRef.current, webview as HTMLElement & { style: CSSStyleDeclaration });
      }
    };

    const handleFailLoad = (_e: unknown) => {
      const event = _e as {
        isMainFrame?: boolean;
        errorDescription?: string;
        errorCode?: number;
      };
      if (event?.isMainFrame) {
        console.error(
          `[PlatformView] Failed to load ${url}:`,
          event.errorCode,
          event.errorDescription,
        );
        setLoading(false);
        setError(event.errorDescription ?? "Failed to load");
      }
    };

    const handleDidStartLoading = () => {
      if (!hasLoaded) setLoading(true);
    };

    webview.addEventListener("did-finish-load", handleFinishLoad);
    webview.addEventListener("did-fail-load", handleFailLoad);
    webview.addEventListener("did-start-loading", handleDidStartLoading);

    return () => {
      webview.removeEventListener("did-finish-load", handleFinishLoad);
      webview.removeEventListener("did-fail-load", handleFailLoad);
      webview.removeEventListener("did-start-loading", handleDidStartLoading);
    };
  }, [hasLoaded, url]);

  useEffect(() => {
    const container = containerRef.current;
    const webview = webviewRef.current;
    if (!container || !webview) return;

    const sync = () =>
      syncWebviewSize(
        container,
        webview as HTMLElement & { style: CSSStyleDeclaration },
      );

    sync();
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(sync);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      data-platform-id={platformId}
      className="relative h-full min-h-0 w-full overflow-hidden"
      style={{
        gridArea: "stack",
        background: "var(--bg-primary)",
        visibility: active ? "visible" : "hidden",
      }}
    >
      {loading && !hasLoaded && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center"
          style={{ background: "var(--bg-primary)" }}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-jexxxus-pink/30 border-t-jexxxus-pink" />
            <div className="text-xs" style={{ color: "var(--text-faint)" }}>
              Loading…
            </div>
          </div>
        </div>
      )}
      {error && !loading && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center"
          style={{ background: "var(--bg-primary)" }}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="text-sm text-red-400/80">Failed to load page</div>
            <div className="text-xs" style={{ color: "var(--text-faint)" }}>
              {error}
            </div>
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
        autosize={"on" as any}
        tabIndex={-1}
        style={{
          position: "absolute",
          inset: 0,
          display: "block",
          border: "none",
        }}
        allowpopups={"true" as any}
        webpreferences={
          "allowRunningInsecureContent=true,contextIsolation=true,nativeWindowOpen=true" as any
        }
      />
    </div>
  );
}