import { app, safeStorage } from "electron";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";

const SESSION_FILE = "auth-session.bin";
/** v0.2.3 legacy plaintext fallback — migrated on read, then removed. */
const LEGACY_SESSION_FILE = "auth-session.json";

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

function userDataDir(): string {
  const dir = app.getPath("userData");
  mkdirSync(dir, { recursive: true });
  return dir;
}

function encryptedSessionPath(): string {
  return join(userDataDir(), SESSION_FILE);
}

function legacySessionPath(): string {
  return join(userDataDir(), LEGACY_SESSION_FILE);
}

function parseSessionJson(raw: string): PersistedAuthSession | null {
  try {
    const session = JSON.parse(raw) as PersistedAuthSession;
    if (!session.token || !session.userId || !session.email) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function readEncryptedSessionFile(): PersistedAuthSession | null {
  const path = encryptedSessionPath();
  if (!existsSync(path)) {
    return null;
  }

  try {
    const data = readFileSync(path);
    if (safeStorage.isEncryptionAvailable()) {
      const json = safeStorage.decryptString(data);
      return parseSessionJson(json);
    }
    return parseSessionJson(data.toString("utf8"));
  } catch (err) {
    console.warn("[auth-store] Failed to read encrypted session:", err);
    return null;
  }
}

function readLegacySessionFile(): PersistedAuthSession | null {
  const path = legacySessionPath();
  if (!existsSync(path)) {
    return null;
  }

  try {
    return parseSessionJson(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function writeEncryptedSessionFile(session: PersistedAuthSession): void {
  const path = encryptedSessionPath();
  const json = JSON.stringify(session);

  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(json);
    writeFileSync(path, encrypted);
  } else {
    writeFileSync(path, json, { mode: 0o600 });
  }

  try {
    chmodSync(path, 0o600);
  } catch {
    /* best effort */
  }
}

function deleteSessionFiles(): void {
  for (const path of [encryptedSessionPath(), legacySessionPath()]) {
    try {
      if (existsSync(path)) {
        unlinkSync(path);
      }
    } catch {
      /* ignore */
    }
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
      credentials?: PersistedAuthSession & { accessToken?: string; token?: string };
    };

    const creds =
      data.accessToken !== undefined
        ? data
        : data.credentials
          ? {
              ...data.credentials,
              accessToken:
                data.credentials.accessToken ?? data.credentials.token,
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
  const encrypted = readEncryptedSessionFile();
  if (encrypted) {
    return encrypted;
  }

  const legacy = readLegacySessionFile();
  if (legacy) {
    await savePersistedSession(legacy);
    return legacy;
  }

  return null;
}

export async function savePersistedSession(
  session: PersistedAuthSession,
): Promise<void> {
  writeEncryptedSessionFile(session);

  try {
    if (existsSync(legacySessionPath())) {
      unlinkSync(legacySessionPath());
    }
  } catch {
    /* ignore */
  }
}

export async function clearPersistedSession(): Promise<void> {
  deleteSessionFiles();
}