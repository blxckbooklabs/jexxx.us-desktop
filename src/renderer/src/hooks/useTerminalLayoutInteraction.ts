import { useCallback, useEffect, useRef, useState } from "react";
import {
  type ContentBounds,
  type TerminalDock,
  isHorizontalDock,
  nearestDock,
} from "../../../shared/terminal-dock";

interface UseTerminalLayoutInteractionOptions {
  terminalDock: TerminalDock;
  setTerminalDock: (dock: TerminalDock) => void;
  setTerminalSize: (size: number) => void;
  contentBoundsRef: React.RefObject<ContentBounds>;
  clampTerminalSize: (value: number) => number;
}

function sizeFromPointer(
  dock: TerminalDock,
  bounds: ContentBounds,
  clientX: number,
  clientY: number,
): number {
  if (isHorizontalDock(dock)) {
    const fromTop = clientY - bounds.top;
    const fromBottom = bounds.bottom - clientY;
    return dock === "top" ? fromTop : fromBottom;
  }
  const fromLeft = clientX - bounds.left;
  const fromRight = bounds.right - clientX;
  return dock === "left" ? fromLeft : fromRight;
}

export function useTerminalLayoutInteraction({
  terminalDock,
  setTerminalDock,
  setTerminalSize,
  contentBoundsRef,
  clampTerminalSize,
}: UseTerminalLayoutInteractionOptions) {
  const terminalDockRef = useRef(terminalDock);
  terminalDockRef.current = terminalDock;

  const resizingPointerRef = useRef<number | null>(null);
  const dockPointerRef = useRef<number | null>(null);
  const dockDragActiveRef = useRef(false);
  const dockDragStartRef = useRef({ x: 0, y: 0 });
  const dockDragPosRef = useRef({ x: 0, y: 0 });

  const DRAG_THRESHOLD_PX = 6;

  const [dockPreview, setDockPreview] = useState<TerminalDock | null>(null);
  const [isDockDragging, setIsDockDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);

  const clearChromeLock = useCallback(() => {
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  const endResize = useCallback(() => {
    if (resizingPointerRef.current === null) return;
    resizingPointerRef.current = null;
    setIsResizing(false);
    clearChromeLock();
  }, [clearChromeLock]);

  const cancelDockPointer = useCallback(() => {
    dockPointerRef.current = null;
    dockDragActiveRef.current = false;
    setIsDockDragging(false);
    setDockPreview(null);
    clearChromeLock();
  }, [clearChromeLock]);

  const endDockDrag = useCallback(
    (clientX: number, clientY: number) => {
      if (dockPointerRef.current === null) return;

      const wasDragging = dockDragActiveRef.current;
      dockPointerRef.current = null;
      dockDragActiveRef.current = false;
      setIsDockDragging(false);
      setDockPreview(null);
      clearChromeLock();

      if (!wasDragging) return;

      const bounds = contentBoundsRef.current;
      const next = nearestDock(clientX, clientY, bounds);
      if (next !== terminalDockRef.current) {
        setTerminalDock(next);
      }
    },
    [clearChromeLock, contentBoundsRef, setTerminalDock],
  );

  const releaseAll = useCallback(() => {
    endResize();
    cancelDockPointer();
  }, [cancelDockPointer, endResize]);

  useEffect(() => {
    const onBlur = () => releaseAll();
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [releaseAll]);

  const resizeHandleProps = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || dockPointerRef.current !== null) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      resizingPointerRef.current = e.pointerId;
      setIsResizing(true);
      document.body.style.userSelect = "none";
      document.body.style.cursor = isHorizontalDock(terminalDockRef.current)
        ? "row-resize"
        : "col-resize";

      const bounds = contentBoundsRef.current;
      setTerminalSize(
        clampTerminalSize(
          sizeFromPointer(
            terminalDockRef.current,
            bounds,
            e.clientX,
            e.clientY,
          ),
        ),
      );
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (resizingPointerRef.current !== e.pointerId) return;
      e.preventDefault();
      const bounds = contentBoundsRef.current;
      setTerminalSize(
        clampTerminalSize(
          sizeFromPointer(
            terminalDockRef.current,
            bounds,
            e.clientX,
            e.clientY,
          ),
        ),
      );
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      if (resizingPointerRef.current !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      endResize();
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      if (resizingPointerRef.current !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      endResize();
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLDivElement>) => {
      if (resizingPointerRef.current === e.pointerId) {
        endResize();
      }
    },
  };

  const headerDragProps = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || resizingPointerRef.current !== null) return;
      if ((e.target as HTMLElement).closest("[data-no-terminal-drag]")) return;
      e.preventDefault();
      e.stopPropagation();
      dockPointerRef.current = e.pointerId;
      dockDragActiveRef.current = false;
      dockDragStartRef.current = { x: e.clientX, y: e.clientY };
      dockDragPosRef.current = { x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dockPointerRef.current !== e.pointerId) return;

      if (!dockDragActiveRef.current) {
        const dx = e.clientX - dockDragStartRef.current.x;
        const dy = e.clientY - dockDragStartRef.current.y;
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;

        dockDragActiveRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsDockDragging(true);
        setDockPreview(terminalDockRef.current);
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
      }

      e.preventDefault();
      dockDragPosRef.current = { x: e.clientX, y: e.clientY };
      const bounds = contentBoundsRef.current;
      const next = nearestDock(e.clientX, e.clientY, bounds);
      setDockPreview((prev) => (prev === next ? prev : next));
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dockPointerRef.current !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      endDockDrag(e.clientX, e.clientY);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dockPointerRef.current !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      endDockDrag(e.clientX, e.clientY);
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLDivElement>) => {
      if (dockPointerRef.current === e.pointerId) {
        endDockDrag(
          dockDragPosRef.current.x,
          dockDragPosRef.current.y,
        );
      }
    },
  };

  return {
    dockPreview,
    isDockDragging,
    isResizing,
    resizeHandleProps,
    headerDragProps,
  };
}