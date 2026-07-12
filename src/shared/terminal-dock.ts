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

export interface DockSlotOrders {
  platform: number;
  resize: number;
  terminal: number;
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

/** Flex `order` values — stable DOM, no remount when dock changes. */
export function getDockSlotOrders(dock: TerminalDock): DockSlotOrders {
  switch (dock) {
    case "left":
      return { terminal: 0, resize: 1, platform: 2 };
    case "right":
      return { platform: 0, resize: 1, terminal: 2 };
    case "top":
      return { terminal: 0, resize: 1, platform: 2 };
    case "bottom":
      return { platform: 0, resize: 1, terminal: 2 };
  }
}

export function getTerminalShellStyle(
  dock: TerminalDock,
  size: number,
): CSSProperties {
  if (isHorizontalDock(dock)) {
    return { height: size, width: "100%", flexShrink: 0 };
  }
  return { width: size, height: "100%", flexShrink: 0 };
}

const GUIDE_STRIP = 3;

/** Rainbow indicator on the outer content edge for the target dock preview. */
export function getDockGuideLine(
  dock: TerminalDock,
  bounds: ContentBounds,
): { left: number; top: number; width: number; height: number } {
  const width = bounds.right - bounds.left;
  const height = bounds.bottom - bounds.top;
  switch (dock) {
    case "left":
      return {
        left: bounds.left,
        top: bounds.top,
        width: GUIDE_STRIP,
        height,
      };
    case "right":
      return {
        left: bounds.right - GUIDE_STRIP,
        top: bounds.top,
        width: GUIDE_STRIP,
        height,
      };
    case "top":
      return {
        left: bounds.left,
        top: bounds.top,
        width,
        height: GUIDE_STRIP,
      };
    case "bottom":
      return {
        left: bounds.left,
        top: bounds.bottom - GUIDE_STRIP,
        width,
        height: GUIDE_STRIP,
      };
  }
}