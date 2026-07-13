import { contextBridge, ipcRenderer } from "electron";
import { join } from "path";
import { PLATFORMS } from "../shared/constants";

const api = {
  shell: {
    openExternal: (url: string) =>
      ipcRenderer.invoke("shell:open-external", url),
  },

  clipboard: {
    writeText: (text: string) =>
      ipcRenderer.invoke("clipboard:write-text", text) as Promise<{
        success: boolean;
        error?: string;
      }>,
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
    syncCookies: () => ipcRenderer.invoke("auth:sync-cookies"),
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
    getCliInfo: () =>
      ipcRenderer.invoke("terminal:get-cli-info") as Promise<{
        source: "bundled" | "dev" | "global" | "missing";
        bundled: boolean;
        bundledPath: string;
        globalInstalled: boolean;
        globalPath: string | null;
        scriptPath: string | null;
        label: string;
        version: string | null;
        revision: string | null;
      }>,
    installGlobal: () =>
      ipcRenderer.invoke("terminal:install-global") as Promise<{
        success: boolean;
        error?: string;
        needsNode?: boolean;
        globalPath?: string | null;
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

  // Per-platform zoom — main forwards shortcuts; renderer applies via <webview>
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
    onShortcut: (callback: (action: "in" | "out" | "reset") => void) => {
      const handler = (_e: unknown, action: "in" | "out" | "reset") =>
        callback(action);
      ipcRenderer.on("platform-zoom:shortcut", handler);
      return () => {
        ipcRenderer.removeListener("platform-zoom:shortcut", handler);
      };
    },
  },

  // Theme sync — monitors jexxxus-theme cookie from webviews
  theme: {
    get: () => ipcRenderer.invoke("theme:get"),
    set: (theme: "light" | "dark" | "system") =>
      ipcRenderer.invoke("theme:set", theme),
    reportFromWeb: (theme: "light" | "dark" | "system") =>
      ipcRenderer.invoke("theme:report-from-web", theme),
    onChange: (callback: (theme: "light" | "dark" | "system") => void) =>
      ipcRenderer.on("theme:change", (_e, theme) => callback(theme)),
  },

  webview: {
    themePreload: join(__dirname, "webview-theme.js"),
  },

  platformReload: {
    onShortcut: (callback: (platformId: string) => void) => {
      const handler = (_e: unknown, platformId: string) => callback(platformId);
      ipcRenderer.on("platform-reload:shortcut", handler);
      return () => {
        ipcRenderer.removeListener("platform-reload:shortcut", handler);
      };
    },
  },

  platformAuth: {
    onSync: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on("platform-auth:sync", handler);
      return () => {
        ipcRenderer.removeListener("platform-auth:sync", handler);
      };
    },
  },
};

export type JexxxusApi = typeof api;

contextBridge.exposeInMainWorld("jexxxus", api);
