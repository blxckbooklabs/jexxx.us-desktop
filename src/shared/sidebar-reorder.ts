/** Thin VHS rainbow insert line while reordering sidebar icons. */

export const SIDEBAR_INSERT_STRIP_PX = 3;

export interface SidebarInsertLine {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Rainbow strip between sidebar icons at the target insert position. */
export function getSidebarInsertLine(
  itemRects: readonly DOMRect[],
  fromIndex: number,
  overIndex: number,
): SidebarInsertLine | null {
  if (
    fromIndex < 0 ||
    overIndex < 0 ||
    fromIndex === overIndex ||
    overIndex >= itemRects.length
  ) {
    return null;
  }

  const rect = itemRects[overIndex];
  const insertBefore = fromIndex > overIndex;
  const top = insertBefore
    ? rect.top - SIDEBAR_INSERT_STRIP_PX / 2
    : rect.bottom - SIDEBAR_INSERT_STRIP_PX / 2;

  return {
    left: rect.left + 6,
    top,
    width: Math.max(0, rect.width - 12),
    height: SIDEBAR_INSERT_STRIP_PX,
  };
}