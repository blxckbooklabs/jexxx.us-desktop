import { useState, useRef, useCallback, useEffect } from "react";
import { MAIN_PLATFORMS, UTILITY_PLATFORMS } from "../../../shared/constants";
import lawFavicon from "../assets/favicons/law.svg";
import docsFavicon from "../assets/favicons/docs.svg";
import SidebarReorderGuide from "./SidebarReorderGuide";

interface SidebarProps {
  activePlatform: string;
  onSelect: (id: string) => void;
  onTerminalToggle: () => void;
  terminalOpen: boolean;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  kind: "platform" | "terminal";
}

const DRAG_THRESHOLD_PX = 4;

const Icons = {
  book: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>,
  spreadsheet: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" /><line x1="15" y1="3" x2="15" y2="21" /></svg>,
  chat: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  tv: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="15" rx="2" /><polyline points="17 2 12 7 7 2" /></svg>,
  feather: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" /><line x1="16" y1="8" x2="2" y2="22" /><line x1="17.5" y1="15" x2="9" y2="15" /></svg>,
  music: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>,
  cross: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 2h2v7h7v2h-7v11h-2V11H4V9h7V2z" /></svg>,
  terminal: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></svg>,
};

const FaviconIcon = ({ src, alt }: { src: string; alt: string }) => (
  <img
    src={src}
    alt={alt}
    width={20}
    height={20}
    className="pointer-events-none select-none"
    draggable={false}
  />
);

const PLATFORM_ICONS: Record<string, React.ReactNode> = {
  book: Icons.book,
  spreadsheet: Icons.spreadsheet,
  "message-circle": Icons.chat,
  tv: Icons.tv,
  feather: Icons.feather,
  music: Icons.music,
  cross: Icons.cross,
  "favicon-law": <FaviconIcon src={lawFavicon} alt="JEXXXUS | Law" />,
  "favicon-docs": <FaviconIcon src={docsFavicon} alt="JEXXXUS | Docs" />,
};

function platformToNavItem(
  platform: (typeof MAIN_PLATFORMS)[number] | (typeof UTILITY_PLATFORMS)[number],
): NavItem {
  return {
    id: platform.id,
    label: platform.label,
    icon: PLATFORM_ICONS[platform.icon] ?? Icons.book,
    kind: "platform",
  };
}

const DEFAULT_MAIN_ITEMS: NavItem[] = MAIN_PLATFORMS.map(platformToNavItem);

/** Bottom dock default (top → bottom): CLI, Docs, Law */
const DEFAULT_BOTTOM_ITEMS: NavItem[] = [
  {
    id: "terminal",
    label: "JEXXXUS | CLI",
    icon: Icons.terminal,
    kind: "terminal",
  },
  ...UTILITY_PLATFORMS.filter((p) => p.id === "docs").map(platformToNavItem),
  ...UTILITY_PLATFORMS.filter((p) => p.id === "law").map(platformToNavItem),
];

const MAIN_ORDER_KEY = "jexxxus-desktop-sidebar-order";
const BOTTOM_ORDER_KEY = "jexxxus-desktop-sidebar-bottom-order";
const LEGACY_UTILITY_ORDER_KEY = "jexxxus-desktop-sidebar-utility-order";

function loadSavedOrder(
  storageKey: string,
  defaultItems: NavItem[],
  legacyKey?: string,
): NavItem[] {
  try {
    let raw = localStorage.getItem(storageKey);
    if (!raw && legacyKey) {
      const legacy = localStorage.getItem(legacyKey);
      if (legacy) {
        const legacyIds: string[] = JSON.parse(legacy);
        raw = JSON.stringify([...legacyIds, "terminal"]);
        localStorage.setItem(storageKey, raw);
        localStorage.removeItem(legacyKey);
      }
    }
    if (!raw) return defaultItems;

    const savedIds: string[] = JSON.parse(raw);
    const reordered = savedIds
      .map((id) => defaultItems.find((item) => item.id === id))
      .filter((item): item is NavItem => item !== undefined);
    const missing = defaultItems.filter((item) => !savedIds.includes(item.id));
    if (reordered.length === 0) return defaultItems;
    return [...reordered, ...missing];
  } catch {
    return defaultItems;
  }
}

function reorderItems(items: NavItem[], fromIndex: number, toIndex: number): NavItem[] {
  if (fromIndex === toIndex) return items;
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

function useSavedNavItems(
  defaultItems: NavItem[],
  storageKey: string,
  legacyKey?: string,
) {
  const [items, setItems] = useState<NavItem[]>(() =>
    loadSavedOrder(storageKey, defaultItems, legacyKey),
  );

  const saveOrder = useCallback(
    (newItems: NavItem[]) => {
      localStorage.setItem(
        storageKey,
        JSON.stringify(newItems.map((item) => item.id)),
      );
    },
    [storageKey],
  );

  const commitReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (fromIndex === toIndex) return;
      setItems((prev) => {
        const newItems = reorderItems(prev, fromIndex, toIndex);
        saveOrder(newItems);
        return newItems;
      });
    },
    [saveOrder],
  );

  return { items, commitReorder };
}

interface ReorderableNavGroupProps {
  items: NavItem[];
  activePlatform: string;
  terminalOpen: boolean;
  onSelect: (id: string) => void;
  onTerminalToggle: () => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

function ReorderableNavGroup({
  items,
  activePlatform,
  terminalOpen,
  onSelect,
  onTerminalToggle,
  onReorder,
}: ReorderableNavGroupProps) {
  const [dragFromIndex, setDragFromIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [itemRects, setItemRects] = useState<DOMRect[]>([]);
  const dragFromRef = useRef<number | null>(null);
  const dragOverRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);

  const endDrag = useCallback(() => {
    draggingRef.current = false;
    dragFromRef.current = null;
    dragOverRef.current = null;
    setDragFromIndex(null);
    setDragOverIndex(null);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  }, []);

  const syncItemRects = useCallback(() => {
    setItemRects(
      items.map((_, index) => {
        const node = itemRefs.current[index];
        return node?.getBoundingClientRect() ?? new DOMRect(0, 0, 0, 0);
      }),
    );
  }, [items]);

  const handlePointerDown = useCallback(
    (index: number, event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;

      const startX = event.clientX;
      const startY = event.clientY;

      const handleMove = (ev: PointerEvent) => {
        const dx = Math.abs(ev.clientX - startX);
        const dy = Math.abs(ev.clientY - startY);
        if (!draggingRef.current && dx < DRAG_THRESHOLD_PX && dy < DRAG_THRESHOLD_PX) {
          return;
        }

        if (!draggingRef.current) {
          draggingRef.current = true;
          dragFromRef.current = index;
          setDragFromIndex(index);
          requestAnimationFrame(syncItemRects);
          document.body.style.cursor = "grabbing";
          document.body.style.userSelect = "none";
        }
      };

      const handleUp = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);

        if (draggingRef.current) {
          const fromIndex = dragFromRef.current;
          const toIndex = dragOverRef.current;
          if (fromIndex !== null && toIndex !== null && fromIndex !== toIndex) {
            onReorder(fromIndex, toIndex);
            suppressClickRef.current = true;
          }
        }

        endDrag();
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleUp);
    },
    [endDrag, onReorder, syncItemRects],
  );

  const handlePointerEnter = useCallback((index: number) => {
    if (!draggingRef.current) return;
    dragOverRef.current = index;
    setDragOverIndex(index);
  }, []);

  useEffect(() => {
    itemRefs.current = itemRefs.current.slice(0, items.length);
  }, [items.length]);

  useEffect(() => endDrag, [endDrag]);

  useEffect(() => {
    if (dragFromIndex === null) return;

    syncItemRects();
    const handleMove = () => syncItemRects();
    window.addEventListener("scroll", handleMove, true);
    window.addEventListener("resize", handleMove);
    return () => {
      window.removeEventListener("scroll", handleMove, true);
      window.removeEventListener("resize", handleMove);
    };
  }, [dragFromIndex, dragOverIndex, syncItemRects]);

  const isDragging =
    dragFromIndex !== null &&
    dragOverIndex !== null &&
    dragFromIndex !== dragOverIndex;

  return (
    <>
      <SidebarReorderGuide
        itemRects={itemRects}
        dragFromIndex={dragFromIndex}
        dragOverIndex={dragOverIndex}
        visible={isDragging}
      />
      {items.map((item, index) => {
        const isActive =
          item.kind === "terminal"
            ? terminalOpen
            : activePlatform === item.id;

        return (
          <div
            key={item.id}
            ref={(node) => {
              itemRefs.current[index] = node;
            }}
            role="button"
            tabIndex={0}
            onPointerDown={(e) => handlePointerDown(index, e)}
            onPointerEnter={() => handlePointerEnter(index)}
            onClick={() => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              if (item.kind === "terminal") {
                onTerminalToggle();
              } else {
                onSelect(item.id);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (item.kind === "terminal") {
                  onTerminalToggle();
                } else {
                  onSelect(item.id);
                }
              }
            }}
            className={`sidebar-nav-btn group relative z-[60] flex h-10 w-10 cursor-pointer touch-none items-center justify-center rounded-lg transition-all duration-200 ${
              isActive
                ? "bg-jexxxus-pink/15 text-jexxxus-pink"
                : "hover:bg-white/5"
            } ${dragFromIndex === index ? "opacity-40" : ""}`}
            style={{
              color: isActive ? undefined : "var(--text-faint)",
            }}
            title={`${item.label} — drag to reorder`}
          >
            {item.icon}
            {isActive && (
              <span className="absolute left-0 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-full bg-jexxxus-pink" />
            )}
            <span
              className="pointer-events-none absolute left-12 z-50 whitespace-nowrap rounded-md px-2 py-1 text-xs opacity-0 shadow-lg transition-opacity group-hover:opacity-100"
              style={{
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
              }}
            >
              {item.label}
            </span>
          </div>
        );
      })}
    </>
  );
}

export default function Sidebar({
  activePlatform,
  onSelect,
  onTerminalToggle,
  terminalOpen,
}: SidebarProps) {
  const mainNav = useSavedNavItems(DEFAULT_MAIN_ITEMS, MAIN_ORDER_KEY);
  const bottomNav = useSavedNavItems(
    DEFAULT_BOTTOM_ITEMS,
    BOTTOM_ORDER_KEY,
    LEGACY_UTILITY_ORDER_KEY,
  );

  return (
    <div
      className="sidebar-panel relative flex w-16 flex-col items-center gap-1 border-r pt-10 pb-4"
      style={{
        background: "var(--bg-inset)",
        borderColor: "var(--border-color)",
      }}
    >
      <div className="crt-overlay-local" />
      <div className="grain-overlay-local" />

      <ReorderableNavGroup
        items={mainNav.items}
        activePlatform={activePlatform}
        terminalOpen={terminalOpen}
        onSelect={onSelect}
        onTerminalToggle={onTerminalToggle}
        onReorder={mainNav.commitReorder}
      />

      <div className="flex-1" />

      <ReorderableNavGroup
        items={bottomNav.items}
        activePlatform={activePlatform}
        terminalOpen={terminalOpen}
        onSelect={onSelect}
        onTerminalToggle={onTerminalToggle}
        onReorder={bottomNav.commitReorder}
      />
    </div>
  );
}