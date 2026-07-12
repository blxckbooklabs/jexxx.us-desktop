import { useCallback, useEffect, useState } from "react";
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
    wv.setZoomFactor?.(next);
  });
}

function syncZoomMapToMain(map: PlatformZoomMap): void {
  window.jexxxus?.platformZoom?.syncMap?.(map);
}

export function usePlatformZoom() {
  const [platformZoom, setPlatformZoom] =
    useState<PlatformZoomMap>(loadPlatformZoom);

  useEffect(() => {
    syncZoomMapToMain(platformZoom);
  }, []);

  useEffect(() => {
    const platformZoomApi = window.jexxxus?.platformZoom;
    if (!platformZoomApi?.onUpdated) return;

    return platformZoomApi.onUpdated(({ platformId, zoom }) => {
      setPlatformZoom((prev) => {
        const next = clampZoom(zoom);
        if (prev[platformId] === next) return prev;
        const updated = { ...prev, [platformId]: next };
        savePlatformZoom(updated);
        return updated;
      });
    });
  }, []);

  const setZoomForPlatform = useCallback((platformId: string, zoom: number) => {
    const next = clampZoom(zoom);
    setPlatformZoom((prev) => {
      const updated = { ...prev, [platformId]: next };
      savePlatformZoom(updated);
      syncZoomMapToMain(updated);
      return updated;
    });
    return next;
  }, []);

  const adjustZoom = useCallback((platformId: string, delta: number) => {
    let next = ZOOM_DEFAULT;
    setPlatformZoom((prev) => {
      const current = getPlatformZoom(prev, platformId);
      next = clampZoom(current + delta);
      const updated = { ...prev, [platformId]: next };
      savePlatformZoom(updated);
      syncZoomMapToMain(updated);
      return updated;
    });
    return next;
  }, []);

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