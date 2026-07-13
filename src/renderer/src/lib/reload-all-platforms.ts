import { clearThemePushCache } from "./apply-platform-theme";
import { getPlatformWebview } from "./apply-platform-zoom";
import { safeWebviewCall } from "./webview";

export function reloadAllPlatforms(platformIds: readonly { id: string }[]): void {
  for (const platform of platformIds) {
    const webview = getPlatformWebview(platform.id);
    clearThemePushCache(webview);
    safeWebviewCall(webview, (wv) => {
      wv.reload?.();
    });
  }
}