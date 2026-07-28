export type WebviewTag = HTMLElement & {
  setZoomFactor?: (factor: number) => void;
  getZoomFactor?: () => number;
  getWebContentsId?: () => number;
  insertCSS?: (css: string) => void;
  executeJavaScript?: (code: string) => Promise<unknown>;
  reload?: () => void;
  goBack?: () => void;
  goForward?: () => void;
  loadURL?: (url: string) => void;
  src?: string;
};

/** Run a webview guest API only after dom-ready; silently skip if not ready. */
export function safeWebviewCall(
  webview: WebviewTag | null | undefined,
  action: (wv: WebviewTag) => void,
): void {
  if (!webview) return;
  try {
    action(webview);
  } catch {
    /* guest not attached or dom-ready not emitted yet */
  }
}