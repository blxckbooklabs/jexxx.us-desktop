import { homedir } from "node:os";
import { join } from "node:path";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import type { AuthSession } from "./auth.js";

const CREDS_DIR = join(homedir(), ".jexxxus");
const CREDS_PATH = join(CREDS_DIR, "credentials.json");

interface CredentialsFile {
  credentials?: {
    userId: string;
    email: string;
    fullName?: string;
    imageUrl?: string | null;
    accessToken: string;
    refreshToken: string;
    expiresAt?: string;
    refreshedAt: string;
  };
  providers?: unknown;
}

function ensureCredsDir(): void {
  if (!existsSync(CREDS_DIR)) {
    mkdirSync(CREDS_DIR, { recursive: true, mode: 0o700 });
  }
  try {
    chmodSync(CREDS_DIR, 0o700);
  } catch {
    /* best effort */
  }
}

/** Mirror desktop Clerk session into ~/.jexxxus/credentials.json for the embedded CLI. */
export function syncCliCredentials(session: AuthSession): void {
  if (!session.token || !session.refreshToken) {
    return;
  }

  ensureCredsDir();

  let existing: CredentialsFile = {};
  if (existsSync(CREDS_PATH)) {
    try {
      existing = JSON.parse(readFileSync(CREDS_PATH, "utf8")) as CredentialsFile;
    } catch {
      existing = {};
    }
  }

  const payload: CredentialsFile = {
    ...existing,
    credentials: {
      userId: session.userId,
      email: session.email,
      fullName: session.fullName,
      imageUrl: session.imageUrl ?? null,
      accessToken: session.token,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
      refreshedAt: new Date().toISOString(),
    },
  };

  writeFileSync(CREDS_PATH, JSON.stringify(payload, null, 2), { mode: 0o600 });
  try {
    chmodSync(CREDS_PATH, 0o600);
  } catch {
    /* best effort */
  }
}

/** Clear CLI auth on desktop logout; preserve BLXCKCHAT provider config if present. */
export function clearCliCredentials(): void {
  if (!existsSync(CREDS_PATH)) {
    return;
  }

  try {
    const existing = JSON.parse(readFileSync(CREDS_PATH, "utf8")) as CredentialsFile;
    if (existing.providers !== undefined) {
      writeFileSync(
        CREDS_PATH,
        JSON.stringify({ providers: existing.providers }, null, 2),
        { mode: 0o600 },
      );
      return;
    }
  } catch {
    /* fall through */
  }

  try {
    writeFileSync(CREDS_PATH, "{}", { mode: 0o600 });
  } catch {
    /* ignore */
  }
}