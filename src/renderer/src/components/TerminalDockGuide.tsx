import {
  type TerminalDock,
  type ContentBounds,
  getDockGuideLine,
} from "../../../shared/terminal-dock";

interface TerminalDockGuideProps {
  dock: TerminalDock;
  bounds: ContentBounds | null;
  terminalSize: number;
  visible: boolean;
}

export default function TerminalDockGuide({
  dock,
  bounds,
  terminalSize,
  visible,
}: TerminalDockGuideProps) {
  if (!visible || !bounds) return null;

  const line = getDockGuideLine(dock, bounds, terminalSize);

  return (
    <>
      <div
        className="vhs-rainbow-strip pointer-events-none fixed z-[200] opacity-90 shadow-[0_0_12px_rgba(236,72,153,0.45)]"
        style={{
          left: line.left,
          top: line.top,
          width: line.width,
          height: line.height,
        }}
      />
      <div
        className="pointer-events-none fixed z-[199] border border-jexxxus-pink/25 bg-jexxxus-pink/5"
        style={{
          left:
            dock === "left"
              ? bounds.left
              : dock === "right"
                ? bounds.right - terminalSize
                : bounds.left,
          top:
            dock === "top"
              ? bounds.top
              : dock === "bottom"
                ? bounds.bottom - terminalSize
                : bounds.top,
          width:
            dock === "left" || dock === "right"
              ? terminalSize
              : bounds.right - bounds.left,
          height:
            dock === "top" || dock === "bottom"
              ? terminalSize
              : bounds.bottom - bounds.top,
        }}
      />
    </>
  );
}