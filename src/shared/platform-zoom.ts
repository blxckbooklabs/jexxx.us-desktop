export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2.0;
export const ZOOM_STEP = 0.1;
export const ZOOM_DEFAULT = 1.0;
export const PLATFORM_ZOOM_STORAGE_KEY = "jexxxus-platform-zoom";

export type PlatformZoomMap = Record<string, number>;

export function clampZoom(value: number): number {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, value));
}

export function loadPlatformZoom(): PlatformZoomMap {
  try {
    const raw = localStorage.getItem(PLATFORM_ZOOM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PlatformZoomMap;
    if (!parsed || typeof parsed !== "object") return {};
    const out: PlatformZoomMap = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value === "number" && Number.isFinite(value)) {
        out[id] = clampZoom(value);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function savePlatformZoom(map: PlatformZoomMap): void {
  localStorage.setItem(PLATFORM_ZOOM_STORAGE_KEY, JSON.stringify(map));
}

export function getPlatformZoom(
  map: PlatformZoomMap,
  platformId: string,
): number {
  return clampZoom(map[platformId] ?? ZOOM_DEFAULT);
}