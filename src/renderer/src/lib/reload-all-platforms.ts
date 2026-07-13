import { getPlatformWebview } from "./apply-platform-zoom";
import { safeWebviewCall } from "./webview";

export function reloadAllPlatforms(platformIds: readonly { id: string }[]): void {
  for (const platform of platformIds) {
    safeWebviewCall(getPlatformWebview(platform.id), (webview) => {
      webview.reload?.();
    });
  }
}