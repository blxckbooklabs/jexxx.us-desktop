import { ipcRenderer } from "electron";

type Theme = "light" | "dark" | "system";

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

let lastReported: Theme | null = null;

function reportTheme(theme: unknown): void {
  if (!isTheme(theme)) return;
  lastReported = theme;
  ipcRenderer.sendToHost("jexxxus-theme", theme);
}

window.addEventListener("jexxxus:themechange", (event) => {
  reportTheme((event as CustomEvent).detail);
});

function pollLocalTheme(): void {
  try {
    const stored = localStorage.getItem("jexxxus-theme");
    if (!isTheme(stored) || stored === lastReported) return;
    lastReported = stored;
    ipcRenderer.sendToHost("jexxxus-theme", stored);
  } catch {
    /* guest storage unavailable */
  }
}

window.setInterval(pollLocalTheme, 300);

try {
  const channel = new BroadcastChannel("jexxxus-theme");
  channel.addEventListener("message", (event) => {
    reportTheme(event.data);
  });
} catch {
  /* BroadcastChannel unavailable */
}

pollLocalTheme();