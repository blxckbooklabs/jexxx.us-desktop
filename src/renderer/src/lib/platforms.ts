import { PLATFORMS } from "../../../shared/constants";

/** Canonical platform list for renderer webviews — do not use preload here. */
export const RENDERER_PLATFORMS = PLATFORMS.map(({ id, label, url, section }) => ({
  id,
  label,
  url,
  section,
}));

export function getPlatformById(id: string) {
  return RENDERER_PLATFORMS.find((p) => p.id === id);
}