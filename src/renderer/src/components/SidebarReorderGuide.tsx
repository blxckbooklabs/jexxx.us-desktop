import { getSidebarInsertLine } from "../../../shared/sidebar-reorder";

interface SidebarReorderGuideProps {
  itemRects: readonly DOMRect[];
  dragFromIndex: number | null;
  dragOverIndex: number | null;
  visible: boolean;
}

export default function SidebarReorderGuide({
  itemRects,
  dragFromIndex,
  dragOverIndex,
  visible,
}: SidebarReorderGuideProps) {
  if (!visible || dragFromIndex === null || dragOverIndex === null) {
    return null;
  }

  const line = getSidebarInsertLine(itemRects, dragFromIndex, dragOverIndex);
  if (!line) return null;

  return (
    <div
      className="vhs-rainbow-strip pointer-events-none fixed z-[200] rounded-full opacity-90 shadow-[0_0_12px_rgba(236,72,153,0.45)]"
      style={{
        left: line.left,
        top: line.top,
        width: line.width,
        height: line.height,
      }}
    />
  );
}