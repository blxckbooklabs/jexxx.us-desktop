import { useRef, useEffect, useState } from "react";

interface PlatformViewProps {
  url: string;
}

export default function PlatformView({ url }: PlatformViewProps) {
  const webviewRef = useRef<HTMLElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
  }, [url]);

  return (
    <div className="relative h-full w-full bg-white">
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0a0a0f]">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-jexxxus-pink/30 border-t-jexxxus-pink" />
            <div className="text-xs text-white/40">Loading {url}…</div>
          </div>
        </div>
      )}
      <webview
        ref={webviewRef as any}
        src={url}
        className="h-full w-full"
        allowpopups={true}
        onLoad={() => setLoading(false)}
        onError={() => setLoading(false)}
      />
    </div>
  );
}
