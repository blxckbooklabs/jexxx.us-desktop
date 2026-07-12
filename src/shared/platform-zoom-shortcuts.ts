export type ZoomShortcutAction = "in" | "out" | "reset";

export interface ZoomShortcutInput {
  type: string;
  meta?: boolean;
  control?: boolean;
  key: string;
  code?: string;
}

/** Match macOS accessibility zoom shortcuts (Cmd+=, Cmd+-, Cmd+0, Cmd+, Cmd+.). */
export function matchZoomShortcut(
  input: ZoomShortcutInput,
): ZoomShortcutAction | null {
  if (input.type !== "keyDown") return null;
  if (!input.meta || input.control) return null;

  const { key, code } = input;

  if (
    key === "=" ||
    key === "+" ||
    key === "," ||
    code === "Equal" ||
    code === "NumpadAdd" ||
    code === "Comma"
  ) {
    return "in";
  }

  if (
    key === "-" ||
    key === "_" ||
    key === "." ||
    code === "Minus" ||
    code === "NumpadSubtract" ||
    code === "Period"
  ) {
    return "out";
  }

  if (
    key === "0" ||
    key === ")" ||
    code === "Digit0" ||
    code === "Numpad0"
  ) {
    return "reset";
  }

  return null;
}