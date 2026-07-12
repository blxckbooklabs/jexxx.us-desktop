import { ipcMain, BrowserWindow } from "electron";
import { spawn as ptySpawn } from "node-pty";
import { execSync } from "node:child_process";
import { join } from "node:path";
import { existsSync } from "node:fs";

let ptyProcess: ReturnType<typeof ptySpawn> | null = null;
let mainWindow: BrowserWindow | null = null;
let terminalInputActive = false;

export function setTerminalWindow(win: BrowserWindow): void {
  mainWindow = win;
}

export function isTerminalInputActive(): boolean {
  return terminalInputActive;
}

/** Find the node binary — node-pty requires a real binary, not a shebang script */
function findNodeBinary(): string {
  try {
    return execSync("which node 2>/dev/null", { encoding: "utf8" }).trim();
  } catch {
    return "node";
  }
}

/** Find the jexxxus CLI script — bundled, sibling, or global */
function findCliBinary(): { cmd: string; args: string[]; label: string } {
  const nodeBin = findNodeBinary();

  // 1. Check bundled location (resources/jexxxus-cli/dist/index.js)
  const bundled = join(
    process.resourcesPath ?? "",
    "jexxxus-cli",
    "dist",
    "index.js",
  );
  if (existsSync(bundled)) {
    return { cmd: nodeBin, args: [bundled], label: bundled };
  }

  // 2. Check local dev sibling repo (3 levels up from out/main/)
  const devCli = join(
    __dirname,
    "..",
    "..",
    "..",
    "jexxx.us-cli",
    "dist",
    "index.js",
  );
  if (existsSync(devCli)) {
    return { cmd: nodeBin, args: [devCli], label: `dev: ${devCli}` };
  }

  // 3. Check global install via which, spawn via node (shebang scripts fail in node-pty)
  try {
    const p = execSync("which jexxxus 2>/dev/null", {
      encoding: "utf8",
    }).trim();
    if (p) {
      return { cmd: nodeBin, args: [p], label: `global: ${p}` };
    }
  } catch {}

  // 4. Fallback — try npx
  return {
    cmd: nodeBin,
    args: [
      join(__dirname, "..", "..", "..", "jexxx.us-cli", "dist", "index.js"),
    ],
    label: "npx jexxxus (fallback)",
  };
}

ipcMain.handle("terminal:spawn", async () => {
  if (ptyProcess) {
    ptyProcess.kill();
    ptyProcess = null;
  }
  lastAppliedResize = null;
  pendingResize = null;
  if (resizeTimer) {
    clearTimeout(resizeTimer);
    resizeTimer = null;
  }

  if (!mainWindow) {
    return { success: false, error: "Window not initialized" };
  }

  const { cmd, args, label } = findCliBinary();

  try {
    ptyProcess = ptySpawn(cmd, args, {
      name: "xterm-256color",
      cols: 120,
      rows: 40,
      cwd: process.env.HOME,
      env: {
        ...process.env,
        FORCE_COLOR: "1",
        TERM: "xterm-256color",
      } as Record<string, string>,
    });

    mainWindow.webContents.send(
      "terminal:data",
      `\r\n[JEXXXUS CLI] ${label}\r\n\r\n`,
    );

    ptyProcess.onData((data: string) => {
      mainWindow?.webContents.send("terminal:data", data);
    });

    ptyProcess.onExit(({ exitCode }: { exitCode: number }) => {
      mainWindow?.webContents.send("terminal:exit", { code: exitCode });
      mainWindow?.webContents.send(
        "terminal:data",
        `\r\n[CLI exited with code ${exitCode}]\r\n`,
      );
      ptyProcess = null;
    });

    return { success: true, pid: ptyProcess.pid, label };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});

// Fire-and-forget writes — invoke per keystroke adds async latency that
// breaks blessed TUI key capture in the embedded xterm panel.
ipcMain.on("terminal:write", (_event, data: string) => {
  if (ptyProcess) {
    ptyProcess.write(data);
  }
});

ipcMain.handle("terminal:focus", () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.focus();
  }
  return { success: true };
});

ipcMain.handle("terminal:set-active", (_event, active: boolean) => {
  terminalInputActive = active;
  if (active && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.focus();
  }
  return { success: true };
});

ipcMain.handle("terminal:kill", () => {
  if (ptyProcess) {
    ptyProcess.kill();
    ptyProcess = null;
  }
  return { success: true };
});

let pendingResize: { cols: number; rows: number } | null = null;
let resizeTimer: ReturnType<typeof setTimeout> | null = null;
let lastAppliedResize: { cols: number; rows: number } | null = null;

ipcMain.handle("terminal:resize", (_event, cols: number, rows: number) => {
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
