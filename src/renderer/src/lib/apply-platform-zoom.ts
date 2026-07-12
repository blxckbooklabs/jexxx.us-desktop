import { applyWebviewZoom } from "../hooks/usePlatformZoom";
import type { WebviewTag } from "./webview";

export function getPlatformWebview(platformId: string): WebviewTag | null {
  const wrapper = document.querySelector(
    `[data-platform-id="${platformId}"]`,
  );
  return (wrapper?.querySelector("webview") as WebviewTag | null) ?? null;
}

export function applyZoomToPlatform(platformId: string, zoom: number): void {
  applyWebviewZoom(getPlatformWebview(platformId), zoom);
}

export function applyZoomToPlatforms(
  platforms: readonly { id: string }[],
  getZoom: (platformId: string) => number,
): void {
  for (const platform of platforms) {
    applyZoomToPlatform(platform.id, getZoom(platform.id));
  }
}