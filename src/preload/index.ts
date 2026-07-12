import { contextBridge, ipcRenderer } from "electron";
import { PLATFORMS } from "../shared/constants";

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

  // Platform info — main + utility webviews (Law, Docs in sidebar bottom)
  platforms: {
    list: () =>
      PLATFORMS.map(({ id, label, url, section }) => ({
        id,
        label,
        url,
        section,
      })),
  },

  // Per-platform zoom — main applies setZoomFactor on webview guests
  platformZoom: {
    registerGuest: (platformId: string, webContentsId: number) =>
      ipcRenderer.send("platform-zoom:register-guest", {
        platformId,
        webContentsId,
      }),
    setActive: (platformId: string) =>
      ipcRenderer.send("platform-zoom:set-active", platformId),
    syncMap: (map: Record<string, number>) =>
      ipcRenderer.send("platform-zoom:sync-map", map),
    onUpdated: (
      callback: (data: { platformId: string; zoom: number }) => void,
    ) => {
      const handler = (
        _e: unknown,
        data: { platformId: string; zoom: number },
      ) => callback(data);
      ipcRenderer.on("platform-zoom:updated", handler);
      return () => {
        ipcRenderer.removeListener("platform-zoom:updated", handler);
      };
    },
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
