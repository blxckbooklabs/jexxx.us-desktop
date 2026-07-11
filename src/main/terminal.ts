import { ipcMain } from "electron";
import { spawn, ChildProcess } from "node:child_process";
import { join } from "node:path";
import { existsSync } from "node:fs";

let cliProcess: ChildProcess | null = null;
let mainWindow: import("electron").BrowserWindow | null = null;

export function setTerminalWindow(win: import("electron").BrowserWindow): void {
  mainWindow = win;
}

/** Find the jexxxus CLI binary — bundled or on PATH */
function findCliBinary(): string {
  // Check bundled location first (resources/jexxxus-cli/dist/index.js)
  const bundled = join(process.resourcesPath ?? "", "jexxxus-cli", "dist", "index.js");
  if (existsSync(bundled)) return bundled;

  // Fall back to global install (npm link)
  return "jexxxus";
}

ipcMain.handle("terminal:spawn", async () => {
  if (cliProcess) {
    cliProcess.kill();
    cliProcess = null;
  }

  const binary = findCliBinary();
  const isBundled = binary.endsWith(".js");

  try {
    cliProcess = spawn(isBundled ? "node" : binary, isBundled ? [binary] : [], {
      cwd: process.env.HOME,
      env: { ...process.env, FORCE_COLOR: "1" },
      shell: !isBundled,
    });

    cliProcess.stdout?.on("data", (data: Buffer) => {
      mainWindow?.webContents.send("terminal:data", data.toString("utf8"));
    });

    cliProcess.stderr?.on("data", (data: Buffer) => {
      mainWindow?.webContents.send("terminal:data", data.toString("utf8"));
    });

    cliProcess.on("exit", (code) => {
      mainWindow?.webContents.send("terminal:exit", { code });
      cliProcess = null;
    });

    return { success: true, pid: cliProcess.pid };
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
  // node-pty would handle this; with child_process we can't resize PTY
  // This is a stub for M2 when we add node-pty
  return { success: true };
});
