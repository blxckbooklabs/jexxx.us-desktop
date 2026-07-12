import type { CSSProperties } from "react";

export type TerminalDock = "right" | "left" | "top" | "bottom";

export const TERMINAL_SIZE_MIN = 300;
export const TERMINAL_SIZE_MAX = 900;
export const TERMINAL_SIZE_DEFAULT = 480;

export interface ContentBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function isHorizontalDock(dock: TerminalDock): boolean {
  return dock === "top" || dock === "bottom";
}

/** Pick the nearest content-area edge for dock snapping while dragging. */
export function nearestDock(
  clientX: number,
  clientY: number,
  bounds: ContentBounds,
): TerminalDock {
  const width = Math.max(1, bounds.right - bounds.left);
  const height = Math.max(1, bounds.bottom - bounds.top);
  const x = (clientX - bounds.left) / width;
  const y = (clientY - bounds.top) / height;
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

const RESIZE_TRACK = "4px";

/**
 * CSS Grid layout keeps TerminalPanel mounted at a stable grid cell while
 * dock position changes — prevents PTY respawn flicker when moving edges.
 */
export function getDockGridStyle(
  dock: TerminalDock,
  size: number,
  terminalOpen: boolean,
): CSSProperties {
  if (!terminalOpen) {
    return {
      display: "grid",
      gridTemplateAreas: '"platform"',
      gridTemplateColumns: "1fr",
      gridTemplateRows: "1fr",
      minHeight: 0,
      minWidth: 0,
    };
  }

  const main = `${size}px`;

  switch (dock) {
    case "left":
      return {
        display: "grid",
        gridTemplateAreas: '"terminal resize platform"',
        gridTemplateColumns: `${main} ${RESIZE_TRACK} 1fr`,
        gridTemplateRows: "1fr",
        minHeight: 0,
        minWidth: 0,
      };
    case "right":
      return {
        display: "grid",
        gridTemplateAreas: '"platform resize terminal"',
        gridTemplateColumns: `1fr ${RESIZE_TRACK} ${main}`,
        gridTemplateRows: "1fr",
        minHeight: 0,
        minWidth: 0,
      };
    case "top":
      return {
        display: "grid",
        gridTemplateAreas: '"terminal" "resize" "platform"',
        gridTemplateRows: `${main} ${RESIZE_TRACK} 1fr`,
        gridTemplateColumns: "1fr",
        minHeight: 0,
        minWidth: 0,
      };
    case "bottom":
      return {
        display: "grid",
        gridTemplateAreas: '"platform" "resize" "terminal"',
        gridTemplateRows: `1fr ${RESIZE_TRACK} ${main}`,
        gridTemplateColumns: "1fr",
        minHeight: 0,
        minWidth: 0,
      };
  }
}

/** Pixel position of the rainbow split-line for the target dock preview. */
export function getDockGuideLine(
  dock: TerminalDock,
  bounds: ContentBounds,
  terminalSize: number,
): { left: number; top: number; width: number; height: number } {
  switch (dock) {
    case "left":
      return {
        left: bounds.left + terminalSize,
        top: bounds.top,
        width: 3,
        height: bounds.bottom - bounds.top,
      };
    case "right":
      return {
        left: bounds.right - terminalSize,
        top: bounds.top,
        width: 3,
        height: bounds.bottom - bounds.top,
      };
    case "top":
      return {
        left: bounds.left,
        top: bounds.top + terminalSize,
        width: bounds.right - bounds.left,
        height: 3,
      };
    case "bottom":
      return {
        left: bounds.left,
        top: bounds.bottom - terminalSize,
        width: bounds.right - bounds.left,
        height: 3,
      };
  }
}