import { contextBridge, ipcRenderer } from "electron";

const api = {
  // Auto-updater
  updater: {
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
    deviceStart: (codeChallenge: string) =>
      ipcRenderer.invoke("auth:device-start", codeChallenge),
    devicePoll: (userCode: string) =>
      ipcRenderer.invoke("auth:device-poll", userCode),
    getSession: () => ipcRenderer.invoke("auth:get-session"),
    logout: () => ipcRenderer.invoke("auth:logout"),
  },

  // Terminal (JEXXXUS CLI)
  terminal: {
    spawn: () => ipcRenderer.invoke("terminal:spawn"),
    write: (data: string) => ipcRenderer.invoke("terminal:write", data),
    kill: () => ipcRenderer.invoke("terminal:kill"),
    resize: (cols: number, rows: number) =>
      ipcRenderer.invoke("terminal:resize", cols, rows),
    onData: (callback: (data: string) => void) =>
      ipcRenderer.on("terminal:data", (_e, data) => callback(data)),
    onExit: (callback: (data: { code: number | null }) => void) =>
      ipcRenderer.on("terminal:exit", (_e, data) => callback(data)),
  },

  // Platform info
  platforms: {
    list: () =>
      [
        { id: "blxckbook", label: "BLXCKBOOK", url: "https://blxckbook.jexxx.us" },
        { id: "blxckchat", label: "BLXCKCHAT", url: "https://blxckchat.jexxx.us" },
        { id: "nxt", label: "NXT.spread", url: "https://dxsh.nxt.jexxx.us" },
        { id: "tv", label: "JEXXXUS | TV", url: "https://tv.jexxx.us" },
        { id: "music", label: "JEXXXUS | Music", url: "https://music.jexxx.us" },
        { id: "veil", label: "VEIL", url: "https://veil.jexxx.us" },
      ] as const,
  },
};

export type JexxxusApi = typeof api;

contextBridge.exposeInMainWorld("jexxxus", api);
