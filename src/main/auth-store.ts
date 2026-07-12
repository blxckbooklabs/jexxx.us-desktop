import { app } from "electron";
import { homedir } from "node:os";
import { join } from "node:path";
import { chmodSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import keytar from "keytar";

const KEYCHAIN_SERVICE = "com.jexxxus.desktop";
const KEYCHAIN_ACCOUNT = "clerk-session";
const SESSION_FILE = "auth-session.json";

export interface PersistedAuthSession {
  token: string;
  refreshToken?: string;
  expiresAt?: string;
  email: string;
  userId: string;
  fullName?: string;
  imageUrl?: string | null;
  refreshedAt?: string;
}

function sessionFilePath(): string {
  const dir = app.getPath("userData");
  mkdirSync(dir, { recursive: true });
  return join(dir, SESSION_FILE);
}

function writeSessionFile(session: PersistedAuthSession): void {
  const path = sessionFilePath();
  writeFileSync(path, JSON.stringify(session), { mode: 0o600 });
  try {
    chmodSync(path, 0o600);
  } catch {
    /* best effort */
  }
}

function readSessionFile(): PersistedAuthSession | null {
  try {
    const path = sessionFilePath();
    const raw = readFileSync(path, "utf8");
    return JSON.parse(raw) as PersistedAuthSession;
  } catch {
    return null;
  }
}

function deleteSessionFile(): void {
  try {
    unlinkSync(sessionFilePath());
  } catch {
    /* ignore */
  }
}

/** Fallback: reuse CLI credentials if the user already ran `jexxxus auth login`. */
export function loadCliCredentialsFallback(): PersistedAuthSession | null {
  try {
    const path = join(homedir(), ".jexxxus", "credentials.json");
    const raw = readFileSync(path, "utf8");
    const data = JSON.parse(raw) as {
      accessToken?: string;
      refreshToken?: string;
      expiresAt?: string;
      email?: string;
      userId?: string;
      fullName?: string;
      imageUrl?: string | null;
      credentials?: PersistedAuthSession & { accessToken?: string };
    };

    const creds =
      data.accessToken !== undefined
        ? data
        : data.credentials
          ? {
              ...data.credentials,
              accessToken:
                (data.credentials as { accessToken?: string }).accessToken ??
                (data.credentials as { token?: string }).token,
            }
          : null;

    if (!creds?.accessToken || !creds.userId || !creds.email) {
      return null;
    }

    return {
      token: creds.accessToken,
      refreshToken: creds.refreshToken,
      expiresAt: creds.expiresAt,
      email: creds.email,
      userId: creds.userId,
      fullName: creds.fullName,
      imageUrl: creds.imageUrl ?? null,
    };
  } catch {
    return null;
  }
}

export async function loadPersistedSession(): Promise<PersistedAuthSession | null> {
  try {
    const fromKeychain = await keytar.getPassword(
      KEYCHAIN_SERVICE,
      KEYCHAIN_ACCOUNT,
    );
    if (fromKeychain) {
      return JSON.parse(fromKeychain) as PersistedAuthSession;
    }
  } catch (err) {
    console.warn("[auth-store] Keychain read failed, trying file fallback:", err);
  }

  return readSessionFile();
}

export async function savePersistedSession(
  session: PersistedAuthSession,
): Promise<void> {
  const payload = JSON.stringify(session);

  try {
    await keytar.setPassword(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT, payload);
  } catch (err) {
    console.warn("[auth-store] Keychain write failed, using file fallback:", err);
  }

  writeSessionFile(session);
}

export async function clearPersistedSession(): Promise<void> {
  try {
    await keytar.deletePassword(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
  } catch {
    /* ignore */
  }
  deleteSessionFile();
}