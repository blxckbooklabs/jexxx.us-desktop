import { clipboard, ipcMain, BrowserWindow, app } from "electron";
import { spawn as ptySpawn } from "node-pty";
import { execSync } from "node:child_process";
import { join } from "node:path";
import { chmodSync, existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { kingdomCliEnv } from "../shared/kingdom-env.js";
import { Osc52StreamParser } from "../shared/terminal-osc52.js";
import { isTrustedShellSender } from "./ipc-guard.js";

let ptyProcess: ReturnType<typeof ptySpawn> | null = null;
const osc52Parser = new Osc52StreamParser();
let mainWindow: BrowserWindow | null = null;
let terminalInputActive = false;
let pendingResize: { cols: number; rows: number } | null = null;
let resizeTimer: ReturnType<typeof setTimeout> | null = null;
let lastAppliedResize: { cols: number; rows: number } | null = null;

export type CliSource = "bundled" | "dev" | "global" | "missing";

export interface CliInfo {
  source: CliSource;
  bundled: boolean;
  bundledPath: string;
  globalInstalled: boolean;
  globalPath: string | null;
  scriptPath: string | null;
  label: string;
  version: string | null;
  revision: string | null;
}

function sendToRenderer(channel: string, ...args: unknown[]): boolean {
  const win = mainWindow;
  if (!win || win.isDestroyed()) {
    return false;
  }
  try {
    const { webContents } = win;
    if (webContents.isDestroyed()) {
      return false;
    }
    webContents.send(channel, ...args);
    return true;
  } catch {
    return false;
  }
}

export function disposeTerminal(): void {
  if (ptyProcess) {
    try {
      ptyProcess.kill();
    } catch {
      /* already dead */
    }
    ptyProcess = null;
  }
  osc52Parser.reset();
  terminalInputActive = false;
  lastAppliedResize = null;
  pendingResize = null;
  if (resizeTimer) {
    clearTimeout(resizeTimer);
    resizeTimer = null;
  }
}

export function clearTerminalWindow(): void {
  disposeTerminal();
  mainWindow = null;
}

export function setTerminalWindow(win: BrowserWindow): void {
  if (mainWindow && mainWindow !== win) {
    disposeTerminal();
  }
  mainWindow = win;
}

export function isTerminalInputActive(): boolean {
  return terminalInputActive;
}

function getExpandedPath(): string {
  const home = homedir();
  const extras = [
    "/usr/local/bin",
    "/opt/homebrew/bin",
    "/usr/bin",
    "/bin",
    join(home, ".nvm", "current", "bin"),
    join(home, ".local", "bin"),
    process.platform === "win32"
      ? join(process.env.APPDATA ?? "", "npm")
      : join(home, ".npm-global", "bin"),
  ];
  return [...extras, process.env.PATH ?? ""].filter(Boolean).join(
    process.platform === "win32" ? ";" : ":",
  );
}

function shellEnv(): NodeJS.ProcessEnv {
  return { ...process.env, PATH: getExpandedPath() };
}

function which(binary: string): string | null {
  try {
    const cmd =
      process.platform === "win32"
        ? `where ${binary}`
        : `which ${binary} 2>/dev/null`;
    const result = execSync(cmd, {
      encoding: "utf8",
      env: shellEnv(),
    }).trim();
    if (!result) return null;
    return result.split(/\r?\n/)[0]?.trim() || null;
  } catch {
    return null;
  }
}

function bundledCliPath(): string {
  return join(process.resourcesPath ?? "", "jexxxus-cli", "dist", "index.js");
}

function devCliPath(): string {
  return join(__dirname, "..", "..", "..", "jexxx.us-cli", "dist", "index.js");
}

function findNodeBinary(): string {
  if (app.isPackaged) {
    return process.execPath;
  }
  return which("node") ?? "node";
}

function usesElectronAsNode(): boolean {
  return app.isPackaged;
}

interface CliBinary {
  cmd: string;
  args: string[];
  label: string;
  source: CliSource;
  scriptPath: string;
  electronAsNode: boolean;
}

function readCliPackageMeta(
  scriptPath: string,
): { version: string | null; revision: string | null } {
  const cliRoot = join(scriptPath, "..", "..");
  let version: string | null = null;
  let revision: string | null = null;

  try {
    const pkg = JSON.parse(
      readFileSync(join(cliRoot, "package.json"), "utf8"),
    ) as { version?: string };
    version = pkg.version ?? null;
  } catch {
    /* ignore */
  }

  try {
    revision = readFileSync(join(cliRoot, "CLI_REV"), "utf8").trim() || null;
  } catch {
    /* ignore */
  }

  return { version, revision };
}

function resolveCliBinary(): CliBinary | null {
  if (!app.isPackaged) {
    const devCli = devCliPath();
    if (existsSync(devCli)) {
      return {
        cmd: findNodeBinary(),
        args: [devCli],
        label: `dev: ${devCli}`,
        source: "dev",
        scriptPath: devCli,
        electronAsNode: false,
      };
    }
  }

  const bundled = bundledCliPath();
  if (existsSync(bundled)) {
    return {
      cmd: findNodeBinary(),
      args: [bundled],
      label: "bundled",
      source: "bundled",
      scriptPath: bundled,
      electronAsNode: usesElectronAsNode(),
    };
  }

  const devCli = devCliPath();
  if (existsSync(devCli)) {
    return {
      cmd: findNodeBinary(),
      args: [devCli],
      label: `dev: ${devCli}`,
      source: "dev",
      scriptPath: devCli,
      electronAsNode: false,
    };
  }

  const globalPath = which("jexxxus");
  if (globalPath) {
    return {
      cmd: findNodeBinary(),
      args: [globalPath],
      label: `global: ${globalPath}`,
      source: "global",
      scriptPath: globalPath,
      electronAsNode: usesElectronAsNode(),
    };
  }

  return null;
}

export function getCliInfo(): CliInfo {
  const resolved = resolveCliBinary();
  const bundledPath = bundledCliPath();
  const globalPath = which("jexxxus");
  const meta = resolved?.scriptPath
    ? readCliPackageMeta(resolved.scriptPath)
    : { version: null, revision: null };

  return {
    source: resolved?.source ?? "missing",
    bundled: existsSync(bundledPath),
    bundledPath,
    globalInstalled: globalPath !== null,
    globalPath,
    scriptPath: resolved?.scriptPath ?? null,
    label: resolved?.label ?? "not found",
    version: meta.version,
    revision: meta.revision,
  };
}

const SENSITIVE_PARENT_ENV_KEYS = new Set([
  "CSC_LINK",
  "CSC_KEY_PASSWORD",
  "APPLE_ID",
  "APPLE_APP_SPECIFIC_PASSWORD",
  "APPLE_TEAM_ID",
  "OPENCODE_API_KEY",
  "GITHUB_TOKEN",
  "GH_TOKEN",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_SESSION_TOKEN",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_KEY",
]);

function ptyEnv(electronAsNode: boolean): Record<string, string> {
  const sanitizedParent: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && !SENSITIVE_PARENT_ENV_KEYS.has(k)) {
      sanitizedParent[k] = v;
    }
  }
  const env: Record<string, string> = {
    ...sanitizedParent,
    ...kingdomCliEnv(),
    PATH: getExpandedPath(),
    FORCE_COLOR: "1",
    TERM: "xterm-256color",
  };
  if (electronAsNode) {
    env.ELECTRON_RUN_AS_NODE = "1";
  }
  return env;
}

function ensurePtySpawnHelperExecutable(): void {
  if (process.platform !== "darwin") return;
  const bases = [
    join(process.resourcesPath ?? "", "app.asar.unpacked", "node_modules", "node-pty"),
    join(__dirname, "..", "..", "node_modules", "node-pty"),
  ];
  for (const base of bases) {
    const candidates = [
      join(base, "prebuilds", `darwin-${process.arch}`, "spawn-helper"),
      join(base, "build", "Release", "spawn-helper"),
    ];
    for (const p of candidates) {
      if (existsSync(p)) {
        try {
          chmodSync(p, 0o755);
        } catch {
          /* ignore if read-only */
        }
      }
    }
  }
}

function startPty(): {
  success: boolean;
  pid?: number;
  label?: string;
  source?: CliSource;
  reused?: boolean;
  error?: string;
  cliInfo?: CliInfo;
} {
  if (ptyProcess) {
    const info = getCliInfo();
    return {
      success: true,
      pid: ptyProcess.pid,
      reused: true,
      source: info.source,
      label: info.label,
    };
  }

  if (!mainWindow || mainWindow.isDestroyed()) {
    return { success: false, error: "Window not available" };
  }

  const cli = resolveCliBinary();
  const cliInfo = getCliInfo();

  if (!cli) {
    return {
      success: false,
      error: "JEXXXUS CLI not found",
      cliInfo,
      source: "missing",
    };
  }

  try {
    ensurePtySpawnHelperExecutable();
    const rawCwd = process.env.HOME ?? homedir();
    const safeCwd = existsSync(rawCwd) ? rawCwd : homedir();
    const spawnOptions = (electronAsNode: boolean) => ({
      name: "xterm-256color",
      cols: 120,
      rows: 40,
      cwd: safeCwd,
      env: ptyEnv(electronAsNode),
    });

    try {
      ptyProcess = ptySpawn(cli.cmd, cli.args, spawnOptions(cli.electronAsNode));
    } catch (firstErr) {
      const sysNode = which("node");
      if (cli.electronAsNode && sysNode) {
        ptyProcess = ptySpawn(sysNode, cli.args, spawnOptions(false));
      } else {
        const quotedArgs = cli.args.map((a) => `'${a.replace(/'/g, "'\\''")}'`).join(" ");
        const shellBin = existsSync("/bin/zsh") ? "/bin/zsh" : "/bin/sh";
        if (process.platform === "darwin" && sysNode) {
          ptyProcess = ptySpawn(
            shellBin,
            ["-l", "-c", `exec '${sysNode.replace(/'/g, "'\\''")}' ${quotedArgs}`],
            spawnOptions(false),
          );
        } else {
          throw firstErr;
        }
      }
    }

    const sourceLabel =
      cli.source === "bundled"
        ? "bundled with JEXXXUS"
        : cli.source === "global"
          ? "system install"
          : cli.label;

    sendToRenderer(
      "terminal:data",
      `\r\n[JEXXXUS CLI] ${sourceLabel}\r\n\r\n`,
    );

    ptyProcess.onData((data: string) => {
      const { cleaned, copies } = osc52Parser.feed(data);
      // Only honor OSC 52 clipboard writes when the terminal panel is actively focused
      // so background/unfocused CLI output cannot silently spoof the system clipboard.
      const allowOsc52Clipboard =
        terminalInputActive &&
        mainWindow !== null &&
        !mainWindow.isDestroyed() &&
        mainWindow.isFocused();
      if (allowOsc52Clipboard) {
        for (const text of copies) {
          try {
            clipboard.writeText(text);
          } catch {
            /* best-effort */
          }
        }
      }
      if (!cleaned) return;
      if (!sendToRenderer("terminal:data", cleaned)) {
        disposeTerminal();
      }
    });

    ptyProcess.onExit(({ exitCode }: { exitCode: number }) => {
      sendToRenderer("terminal:exit", { code: exitCode, cliInfo: getCliInfo() });
      sendToRenderer(
        "terminal:data",
        `\r\n[CLI exited with code ${exitCode}]\r\n`,
      );
      ptyProcess = null;
    });

    return {
      success: true,
      pid: ptyProcess.pid,
      label: cli.label,
      source: cli.source,
      cliInfo,
    };
  } catch (err) {
    return { success: false, error: String(err), cliInfo };
  }
}

ipcMain.handle("terminal:spawn", async (event) => {
  if (!isTrustedShellSender(event)) {
    return { success: false, error: "Unauthorized IPC sender" };
  }
  return startPty();
});

ipcMain.handle("terminal:is-running", (event) => {
  if (!isTrustedShellSender(event)) {
    return { running: false, pid: null };
  }
  return {
    running: ptyProcess !== null,
    pid: ptyProcess?.pid ?? null,
  };
});

ipcMain.handle("terminal:get-cli-info", (event) => {
  if (!isTrustedShellSender(event)) return null;
  return getCliInfo();
});

ipcMain.handle("terminal:install-global", async (event) => {
  if (!isTrustedShellSender(event)) {
    return { success: false, error: "Unauthorized IPC sender" };
  }
  const bundledDir = join(process.resourcesPath ?? "", "jexxxus-cli");
  if (!existsSync(join(bundledDir, "dist", "index.js"))) {
    const devDir = join(__dirname, "..", "..", "..", "jexxx.us-cli");
    if (!existsSync(join(devDir, "dist", "index.js"))) {
      return {
        success: false,
        error: "Bundled CLI not found in this install",
      };
    }
  }

  const installDir = existsSync(join(bundledDir, "package.json"))
    ? bundledDir
    : join(__dirname, "..", "..", "..", "jexxx.us-cli");

  const npm = which("npm");
  if (!npm) {
    return {
      success: false,
      error:
        "npm not found. Install Node.js from https://nodejs.org, then try again.",
      needsNode: true,
    };
  }

  try {
    execSync(`"${npm}" install -g "${installDir}"`, {
      encoding: "utf8",
      env: shellEnv(),
      timeout: 180_000,
      stdio: "pipe",
    });
    return { success: true, globalPath: which("jexxxus") };
  } catch (err) {
    const message =
      err instanceof Error && "stderr" in err
        ? String((err as { stderr?: Buffer }).stderr ?? err.message)
        : String(err);
    return { success: false, error: message.trim() || String(err) };
  }
});

ipcMain.on("terminal:write", (event, data: string) => {
  if (!isTrustedShellSender(event)) return;
  if (typeof data !== "string") return;
  if (ptyProcess) {
    ptyProcess.write(data);
  }
});

ipcMain.handle("terminal:focus", (event) => {
  if (!isTrustedShellSender(event)) return { success: false };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.focus();
  }
  return { success: true };
});

ipcMain.handle("terminal:set-active", (event, active: boolean) => {
  if (!isTrustedShellSender(event)) return { success: false };
  terminalInputActive = Boolean(active);
  if (terminalInputActive && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.focus();
  }
  return { success: true };
});

ipcMain.handle("terminal:kill", (event) => {
  if (!isTrustedShellSender(event)) return { success: false };
  disposeTerminal();
  return { success: true };
});

ipcMain.handle("terminal:resize", (event, cols: number, rows: number) => {
  if (!isTrustedShellSender(event)) return { success: false };
  if (!ptyProcess) {
    return { success: true };
  }

  if (
    lastAppliedResize?.cols === cols &&
    lastAppliedResize?.rows === rows &&
    !resizeTimer
  ) {
    return { success: true };
  }

  pendingResize = { cols, rows };
  if (resizeTimer) {
    clearTimeout(resizeTimer);
  }

  resizeTimer = setTimeout(() => {
    resizeTimer = null;
    if (!ptyProcess || !pendingResize) return;
    const { cols: c, rows: r } = pendingResize;
    pendingResize = null;
    if (lastAppliedResize?.cols === c && lastAppliedResize?.rows === r) {
      return;
    }
    ptyProcess.resize(c, r);
    lastAppliedResize = { cols: c, rows: r };
  }, 32);

  return { success: true };
});