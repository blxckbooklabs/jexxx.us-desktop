interface JexxxusApi {
  shell: {
    openExternal: (url: string) => Promise<{ success: boolean; error?: string }>;
  };
  clipboard: {
    writeText: (text: string) => Promise<{ success: boolean; error?: string }>;
  };
  updater: {
    getStatus: () => Promise<{
      status: string;
      version?: string;
      error?: string;
    }>;
    check: () => Promise<unknown>;
    download: () => Promise<{ success: boolean; error?: string }>;
    install: () => void;
    onStatus: (callback: (data: unknown) => void) => void;
    onProgress: (callback: (data: unknown) => void) => void;
  };
  auth: {
    deviceStart: () => Promise<unknown>;
    devicePoll: (userCode: string) => Promise<unknown>;
    getSession: () => Promise<{
      authenticated: true;
      email: string;
      userId: string;
      fullName?: string;
      imageUrl?: string | null;
      expiresAt?: string;
    } | null>;
    syncCookies: () => Promise<{ success: boolean }>;
    logout: () => Promise<{ success: boolean }>;
  };
  terminal: {
    spawn: () => Promise<{
      success: boolean;
      pid?: number;
      reused?: boolean;
      error?: string;
      source?: "bundled" | "dev" | "global" | "missing";
      cliInfo?: {
        source: "bundled" | "dev" | "global" | "missing";
        bundled: boolean;
        globalInstalled: boolean;
        globalPath: string | null;
      };
    }>;
    isRunning: () => Promise<{ running: boolean; pid: number | null }>;
    getCliInfo: () => Promise<{
      source: "bundled" | "dev" | "global" | "missing";
      bundled: boolean;
      bundledPath: string;
      globalInstalled: boolean;
      globalPath: string | null;
      scriptPath: string | null;
      label: string;
      version: string | null;
      revision: string | null;
    }>;
    installGlobal: () => Promise<{
      success: boolean;
      error?: string;
      needsNode?: boolean;
      globalPath?: string | null;
    }>;
    write: (data: string) => void;
    kill: () => Promise<{ success: boolean }>;
    focus: () => Promise<{ success: boolean }>;
    setActive: (active: boolean) => Promise<{ success: boolean }>;
    resize: (cols: number, rows: number) => Promise<{ success: boolean }>;
    onData: (callback: (data: string) => void) => () => void;
    onExit: (callback: (data: { code: number | null }) => void) => () => void;
  };
  platforms: {
    list: () => readonly {
      id: string;
      label: string;
      url: string;
      section: "main" | "utility";
    }[];
  };
  platformZoom: {
    registerGuest: (platformId: string, webContentsId: number) => void;
    setActive: (platformId: string) => void;
    syncMap: (map: Record<string, number>) => void;
    onShortcut: (callback: (action: "in" | "out" | "reset") => void) => () => void;
  };
  theme: {
    get: () => Promise<"light" | "dark" | "system">;
    set: (theme: "light" | "dark" | "system") => Promise<{ success: boolean }>;
    reportFromWeb: (
      theme: "light" | "dark" | "system",
    ) => Promise<{ success: boolean }>;
    onChange: (callback: (theme: "light" | "dark" | "system") => void) => void;
  };
  webview: {
    themePreload: string;
  };
  platformReload: {
    onShortcut: (callback: (platformId: string) => void) => () => void;
  };
  platformAuth: {
    onSync: (callback: () => void) => () => void;
  };
}

declare global {
  interface Window {
    jexxxus: JexxxusApi;
  }
}

export {};
