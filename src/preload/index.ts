import { contextBridge, ipcRenderer } from "electron";

const api = {
  shell: {
    openExternal: (url: string) =>
      ipcRenderer.invoke("shell:open-external", url),
  },

  // Auto-updater
  updater: {
    getStatus: () => ipcRenderer.invoke("updater:get-status"),
    check: () => ipcRenderer.invoke("updater:check"),
    download: () => ipcRenderer.invoke("updater:download"),
    install: () => ipcRenderer.invoke("updater:install"),
    onStatus: (callback: (data: unknown) => void) =>
      ipcRenderer.on("updater:status", (_e, data) => callback(data)),
    onProgress: (callback: (data: unknown) => void) =>
      ipcRenderer.on("updater:progress", (_e, data) => callback(data)),
  },

  // Auth (Clerk device flow via secure.jexxx.us)
  auth: {
    deviceStart: () => ipcRenderer.invoke("auth:device-start"),
    devicePoll: (userCode: string) =>
      ipcRenderer.invoke("auth:device-poll", userCode),
    getSession: () => ipcRenderer.invoke("auth:get-session"),
    logout: () => ipcRenderer.invoke("auth:logout"),
  },

  // Terminal (JEXXXUS CLI)
  terminal: {
    spawn: () => ipcRenderer.invoke("terminal:spawn"),
    isRunning: () =>
      ipcRenderer.invoke("terminal:is-running") as Promise<{
        running: boolean;
        pid: number | null;
      }>,
    write: (data: string) => ipcRenderer.send("terminal:write", data),
    kill: () => ipcRenderer.invoke("terminal:kill"),
    focus: () => ipcRenderer.invoke("terminal:focus"),
    setActive: (active: boolean) =>
      ipcRenderer.invoke("terminal:set-active", active),
    resize: (cols: number, rows: number) =>
      ipcRenderer.invoke("terminal:resize", cols, rows),
    onData: (callback: (data: string) => void) => {
      const handler = (_e: unknown, data: string) => callback(data);
      ipcRenderer.on("terminal:data", handler);
      return () => {
        ipcRenderer.removeListener("terminal:data", handler);
      };
    },
    onExit: (callback: (data: { code: number | null }) => void) => {
      const handler = (_e: unknown, data: { code: number | null }) =>
        callback(data);
      ipcRenderer.on("terminal:exit", handler);
      return () => {
        ipcRenderer.removeListener("terminal:exit", handler);
      };
    },
  },

  // Platform info — default order: BLXCKBOOK, NXT, BLXCKCHAT, TV, VEIL, Music
  platforms: {
    list: () =>
      [
        {
          id: "blxckbook",
          label: "BLXCKBOOK",
          url: "https://dxsh.blxckbook.jexxx.us",
        },
        { id: "nxt", label: "NXT.spread", url: "https://dxsh.nxt.jexxx.us" },
        {
          id: "blxckchat",
          label: "BLXCKCHAT",
          url: "https://blxckchat.jexxx.us/chat",
        },
        { id: "tv", label: "JEXXXUS | TV", url: "https://tv.jexxx.us" },
        { id: "veil", label: "VEIL", url: "https://veil.jexxx.us" },
        {
          id: "music",
          label: "JEXXXUS | Music",
          url: "https://music.jexxx.us",
        },
      ] as const,
  },

  // Theme sync — monitors jexxxus-theme cookie from webviews
  theme: {
    get: () => ipcRenderer.invoke("theme:get"),
    set: (theme: "light" | "dark" | "system") =>
      ipcRenderer.invoke("theme:set", theme),
    onChange: (callback: (theme: "light" | "dark" | "system") => void) =>
      ipcRenderer.on("theme:change", (_e, theme) => callback(theme)),
  },
};

export type JexxxusApi = typeof api;

contextBridge.exposeInMainWorld("jexxxus", api);
