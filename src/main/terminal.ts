import { ipcMain, BrowserWindow } from "electron";
import { spawn as ptySpawn } from "node-pty";
import { execSync } from "node:child_process";
import { join } from "node:path";
import { existsSync } from "node:fs";

let ptyProcess: ReturnType<typeof ptySpawn> | null = null;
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
  if (ptyProcess) {
    ptyProcess.kill();
    ptyProcess = null;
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
      env: { ...process.env, FORCE_COLOR: "1", TERM: "xterm-256color" } as Record<string, string>,
    });

    mainWindow.webContents.send("terminal:data", `\r\n[JEXXXUS CLI] ${label}\r\n\r\n`);

    ptyProcess.onData((data: string) => {
      mainWindow?.webContents.send("terminal:data", data);
    });

    ptyProcess.onExit(({ exitCode }: { exitCode: number }) => {
      mainWindow?.webContents.send("terminal:exit", { code: exitCode });
      mainWindow?.webContents.send("terminal:data", `\r\n[CLI exited with code ${exitCode}]\r\n`);
      ptyProcess = null;
    });

    return { success: true, pid: ptyProcess.pid, label };
  } catch (err) {
    return { success: false, error: String(err) };
  }
});

ipcMain.handle("terminal:write", (_event, data: string) => {
  if (ptyProcess) {
    ptyProcess.write(data);
    return { success: true };
  }
  return { success: false, error: "CLI process not running" };
});

ipcMain.handle("terminal:kill", () => {
  if (ptyProcess) {
    ptyProcess.kill();
    ptyProcess = null;
  }
  return { success: true };
});

ipcMain.handle("terminal:resize", (_event, cols: number, rows: number) => {
  if (ptyProcess) {
    ptyProcess.resize(cols, rows);
    return { success: true };
  }
  return { success: true };
});
