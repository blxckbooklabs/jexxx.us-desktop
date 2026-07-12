import { useCallback, useState } from "react";
import {
  type PlatformZoomMap,
  ZOOM_DEFAULT,
  ZOOM_STEP,
  clampZoom,
  getPlatformZoom,
  loadPlatformZoom,
  savePlatformZoom,
} from "../../../shared/platform-zoom";

import { safeWebviewCall, type WebviewTag } from "../lib/webview";

export function applyWebviewZoom(
  webview: WebviewTag | null | undefined,
  zoom: number,
): void {
  if (!webview?.setZoomFactor) return;
  const next = clampZoom(zoom);
  safeWebviewCall(webview, (wv) => {
    if (wv.getZoomFactor?.() === next) return;
    wv.setZoomFactor?.(next);
  });
}

export function usePlatformZoom() {
  const [platformZoom, setPlatformZoom] =
    useState<PlatformZoomMap>(loadPlatformZoom);

  const setZoomForPlatform = useCallback((platformId: string, zoom: number) => {
    const next = clampZoom(zoom);
    setPlatformZoom((prev) => {
      const updated = { ...prev, [platformId]: next };
      savePlatformZoom(updated);
      return updated;
    });
    return next;
  }, []);

  const adjustZoom = useCallback(
    (platformId: string, delta: number) => {
      const current = getPlatformZoom(platformZoom, platformId);
      return setZoomForPlatform(platformId, current + delta);
    },
    [platformZoom, setZoomForPlatform],
  );

  const resetZoom = useCallback(
    (platformId: string) => setZoomForPlatform(platformId, ZOOM_DEFAULT),
    [setZoomForPlatform],
  );

  const getZoom = useCallback(
    (platformId: string) => getPlatformZoom(platformZoom, platformId),
    [platformZoom],
  );

  return {
    platformZoom,
    getZoom,
    adjustZoom,
    resetZoom,
    setZoomForPlatform,
    zoomStep: ZOOM_STEP,
  };
}