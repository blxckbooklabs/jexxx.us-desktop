export type TerminalDock = "right" | "left" | "top" | "bottom";

export const TERMINAL_SIZE_MIN = 300;
export const TERMINAL_SIZE_MAX = 900;
export const TERMINAL_SIZE_DEFAULT = 480;

export function isHorizontalDock(dock: TerminalDock): boolean {
  return dock === "top" || dock === "bottom";
}

/** Pick the nearest screen edge for dock snapping while dragging. */
export function nearestDock(
  clientX: number,
  clientY: number,
  viewportWidth: number,
  viewportHeight: number,
): TerminalDock {
  const x = clientX / viewportWidth;
  const y = clientY / viewportHeight;
  const distances: Record<TerminalDock, number> = {
    right: 1 - x,
    left: x,
    bottom: 1 - y,
    top: y,
  };
  return (Object.entries(distances).sort(
    (a, b) => a[1] - b[1],
  )[0]?.[0] ?? "right") as TerminalDock;
}