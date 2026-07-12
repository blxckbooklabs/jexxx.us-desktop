import { ipcMain, BrowserWindow } from "electron";
import { spawn, ChildProcess, execSync } from "node:child_process";
import { join } from "node:path";
import { existsSync } from "node:fs";

let cliProcess: ChildProcess | null = null;
let mainWindow: BrowserWindow | null = null;

export function setTerminalWindow(win: BrowserWindow): void {
  mainWindow = win;
}

/** Find the jexxxus CLI binary — bundled, global, or local dev */
function findCliBinary(): { cmd: string; args: string[]; label: string } {
  // 1. Check bundled location (resources/jexxxus-cli/dist/index.js)
  const bundled = join(process.resourcesPath ?? "", "jexxxus-cli", "dist", "index.js");
  if (existsSync(bundled)) {
    return { cmd: "node", args: [bundled], label: bundled };
  }

  // 2. Check local dev (sibling repo)
  const devCli = join(__dirname, "..", "..", "..", "..", "jexxx.us-cli", "dist", "index.js");
  if (existsSync(devCli)) {
    return { cmd: "node", args: [devCli], label: `dev: ${devCli}` };
  }

  // 3. Check global install via `which jexxxus`
  try {
    const globalPath = execSync("which jexxxus 2>/dev/null", { encoding: "utf8" }).trim();
    if (globalPath) {
      return { cmd: globalPath, args: [], label: `global: ${globalPath}` };
    }
  } catch {
    // which failed — not installed globally
  }

  // 4. Fallback — try npx
  return { cmd: "npx", args: ["jexxxus"], label: "npx jexxxus (fallback)" };
}

ipcMain.handle("terminal:spawn", async () => {
  if (cliProcess) {
    cliProcess.kill();
    cliProcess = null;
  }

  if (!mainWindow) {
    return { success: false, error: "Window not initialized" };
  }

  const { cmd, args, label } = findCliBinary();

  try {
    cliProcess = spawn(cmd, args, {
      cwd: process.env.HOME,
      env: { ...process.env, FORCE_COLOR: "1", TERM: "xterm-256color" },
      shell: false,
    });

    if (!cliProcess.pid) {
      return { success: false, error: `Failed to spawn: ${label}` };
    }

    mainWindow.webContents.send("terminal:data", `\r\n[JEXXXUS CLI] ${label}\r\n\r\n`);

    cliProcess.stdout?.on("data", (data: Buffer) => {
      mainWindow?.webContents.send("terminal:data", data.toString("utf8"));
    });

    cliProcess.stderr?.on("data", (data: Buffer) => {
      mainWindow?.webContents.send("terminal:data", data.toString("utf8"));
    });

    cliProcess.on("exit", (code) => {
      mainWindow?.webContents.send("terminal:exit", { code });
      mainWindow?.webContents.send("terminal:data", `\r\n[CLI exited with code ${code}]\r\n`);
      cliProcess = null;
    });

    cliProcess.on("error", (err) => {
      mainWindow?.webContents.send("terminal:data", `\r\n[CLI error: ${err.message}]\r\n`);
      mainWindow?.webContents.send("terminal:exit", { code: -1 });
      cliProcess = null;
    });

    return { success: true, pid: cliProcess.pid, label };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});

ipcMain.handle("terminal:write", (_event, data: string) => {
  if (cliProcess?.stdin?.writable) {
    cliProcess.stdin.write(data);
    return { success: true };
  }
  return { success: false, error: "CLI process not running" };
});

ipcMain.handle("terminal:kill", () => {
  if (cliProcess) {
    cliProcess.kill();
    cliProcess = null;
  }
  return { success: true };
});

ipcMain.handle("terminal:resize", (_event, _cols: number, _rows: number) => {
  // PTY resize requires node-pty (planned for M2)
  return { success: true };
});
