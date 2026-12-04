import { contextBridge, ipcRenderer } from "electron";

type Theme = "light" | "dark" | "system";

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

let lastReported: Theme | null = null;

function reportTheme(theme: unknown): void {
  if (!isTheme(theme)) return;
  if (theme === lastReported) return;
  lastReported = theme;
  ipcRenderer.sendToHost("jexxxus-theme", theme);
}

try {
  contextBridge.exposeInMainWorld("__JEXXXUS_DESKTOP_THEME__", {
    report: (theme: unknown) => reportTheme(theme),
  });
} catch {
  /* contextBridge unavailable */
}

window.addEventListener("jexxxus:themechange", (event) => {
  reportTheme((event as CustomEvent).detail);
});

try {
  const channel = new BroadcastChannel("jexxxus-theme");
  channel.addEventListener("message", (event) => {
    reportTheme(event.data);
  });
} catch {
  /* BroadcastChannel unavailable */
}

function pollLocalTheme(): void {
  try {
    const hostPushAt = (window as unknown as { __JEXXXUS_HOST_PUSH_AT__?: number })
      .__JEXXXUS_HOST_PUSH_AT__;
    if (hostPushAt && Date.now() - hostPushAt < 2500) return;
    const stored = localStorage.getItem("jexxxus-theme");
    if (!isTheme(stored) || stored === lastReported) return;
    reportTheme(stored);
  } catch {
    /* guest storage unavailable */
  }
}

window.setInterval(pollLocalTheme, 500);