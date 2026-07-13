import { ipcRenderer } from "electron";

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