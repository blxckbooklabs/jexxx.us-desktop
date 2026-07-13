/** Decode OSC 52 base64 payload (UTF-8) from the CLI TUI copy path. */
function decodeOsc52Payload(b64: string): string {
  try {
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return "";
  }
}

const TMUX_OSC52 =
  /\x1bPtmux;\x1b\x1b\]52;[^;]*;[^;]*;([A-Za-z0-9+/=]+)\x07\x1b\\/g;
const PLAIN_OSC52 = /\x1b\]52;[^;]*;([A-Za-z0-9+/=]+)\x07/g;

/**
 * Strip OSC 52 clipboard sequences from PTY output (xterm does not apply them)
 * and return decoded copy payloads for the host clipboard.
 */
export function extractOsc52Copies(data: string): {
  cleaned: string;
  copies: string[];
} {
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