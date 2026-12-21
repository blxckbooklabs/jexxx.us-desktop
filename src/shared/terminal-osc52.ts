const MAX_OSC52_BYTES = 64 * 1024; // 64 KB cap to prevent clipboard DoS

/** Decode OSC 52 base64 payload (UTF-8) with size cap. */
function decodeOsc52Payload(b64: string): string {
  // Base64 expands 3 bytes -> 4 chars; reject oversized payloads before decoding.
  if (b64.length > Math.ceil((MAX_OSC52_BYTES * 4) / 3) + 4) {
    return "";
  }
  try {
    const buf = Buffer.from(b64, "base64");
    if (buf.byteLength > MAX_OSC52_BYTES) return "";
    return buf.toString("utf8");
  } catch {
    return "";
  }
}

/** OSC 52 may terminate with BEL (0x07) or ST (ESC \\). Dye uses ST; CLI uses BEL. */
const OSC52_TERMINATOR = "(?:\x07|\x1b\\\\)";

// Only honor explicit clipboard target `c` (not primary selection `p`).
const TMUX_OSC52 = new RegExp(
  `\\x1bPtmux;\\x1b\\x1b\\]52;c;([A-Za-z0-9+/=]+)${OSC52_TERMINATOR}\\x1b\\\\`,
  "g",
);
const PLAIN_OSC52 = new RegExp(
  `\\x1b\\]52;c;([A-Za-z0-9+/=]+)${OSC52_TERMINATOR}`,
  "g",
);

/** Prefix of an OSC 52 sequence that may still be arriving in the next PTY chunk. */
const OSC52_INCOMPLETE_PREFIX =
  /^\x1b(?:Ptmux(?:;\x1b(?:\]52(?:;c?(?:;[A-Za-z0-9+/=]*)?)?)?)?|\]52(?:;c?(?:;[A-Za-z0-9+/=]*)?)?)?$/;

function findIncompleteEscapeStart(buffer: string): number {
  for (let i = buffer.length - 1; i >= 0; i--) {
    if (buffer[i] !== "\x1b") continue;
    const tail = buffer.slice(i);
    if (PLAIN_OSC52.test(tail)) {
      PLAIN_OSC52.lastIndex = 0;
      continue;
    }
    PLAIN_OSC52.lastIndex = 0;
    if (TMUX_OSC52.test(tail)) {
      TMUX_OSC52.lastIndex = 0;
      continue;
    }
    TMUX_OSC52.lastIndex = 0;
    if (OSC52_INCOMPLETE_PREFIX.test(tail) || tail === "\x1b") {
      return i;
    }
  }
  return -1;
}

function extractFromChunk(data: string): { cleaned: string; copies: string[] } {
  const copies: string[] = [];

  let cleaned = data.replace(TMUX_OSC52, (_match, b64: string) => {
    const text = decodeOsc52Payload(b64);
    if (text) copies.push(text);
    return "";
  });

  cleaned = cleaned.replace(PLAIN_OSC52, (_match, b64: string) => {
    const text = decodeOsc52Payload(b64);
    if (text) copies.push(text);
    return "";
  });

  return { cleaned, copies };
}

/**
 * Stateful OSC 52 filter for PTY output. Strips clipboard sequences (xterm does
 * not apply them) and returns decoded payloads for the host clipboard.
 */
export class Osc52StreamParser {
  private carry = "";

  feed(chunk: string): { cleaned: string; copies: string[] } {
    const buffer = this.carry + chunk;
    const holdFrom = findIncompleteEscapeStart(buffer);
    const processable =
      holdFrom >= 0 ? buffer.slice(0, holdFrom) : buffer;
    this.carry = holdFrom >= 0 ? buffer.slice(holdFrom) : "";

    const { cleaned, copies } = extractFromChunk(processable);
    return { cleaned, copies };
  }

  reset(): void {
    this.carry = "";
  }
}

/** One-shot parse for tests and single chunks. */
export function extractOsc52Copies(data: string): {
  cleaned: string;
  copies: string[];
} {
  return extractFromChunk(data);
}