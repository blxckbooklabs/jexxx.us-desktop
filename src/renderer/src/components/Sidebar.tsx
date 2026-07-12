import { useState, useEffect } from "react";
import lawFavicon from "../assets/favicons/law.svg";
import docsFavicon from "../assets/favicons/docs.svg";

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
}

const Icons = {
  book: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>,
  spreadsheet: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" /><line x1="15" y1="3" x2="15" y2="21" /></svg>,
  chat: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  tv: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="15" rx="2" /><polyline points="17 2 12 7 7 2" /></svg>,
  feather: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" /><line x1="16" y1="8" x2="2" y2="22" /><line x1="17.5" y1="15" x2="9" y2="15" /></svg>,
  music: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>,
  terminal: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></svg>,
};

const FaviconIcon = ({ src, alt }: { src: string; alt: string }) => (
  <img src={src} alt={alt} width={20} height={20} className="pointer-events-none" draggable={false} />
);

const DEFAULT_MAIN_ITEMS: NavItem[] = [
  { id: "blxckbook", label: "BLXCKBOOK", icon: Icons.book },
  { id: "nxt", label: "NXT.spread", icon: Icons.spreadsheet },
  { id: "blxckchat", label: "BLXCKCHAT", icon: Icons.chat },
  { id: "tv", label: "JEXXXUS | TV", icon: Icons.tv },
  { id: "veil", label: "VEIL", icon: Icons.feather },
  { id: "music", label: "JEXXXUS | Music", icon: Icons.music },
];

const DEFAULT_UTILITY_ITEMS: NavItem[] = [
  { id: "law", label: "JEXXXUS | Law", icon: <FaviconIcon src={lawFavicon} alt="JEXXXUS | Law" /> },
  { id: "docs", label: "JEXXXUS | Docs", icon: <FaviconIcon src={docsFavicon} alt="JEXXXUS | Docs" /> },
];

const MAIN_ORDER_KEY = "jexxxus-desktop-sidebar-order";
const UTILITY_ORDER_KEY = "jexxxus-desktop-sidebar-utility-order";

function useReorderableNav(defaultItems: NavItem[], storageKey: string) {
  const [items, setItems] = useState<NavItem[]>(defaultItems);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const savedIds: string[] = JSON.parse(saved);
        const reordered = savedIds
          .map((id) => defaultItems.find((item) => item.id === id))
          .filter((item): item is NavItem => item !== undefined);
        const missing = defaultItems.filter(
          (item) => !savedIds.includes(item.id),
        );
        if (reordered.length > 0) setItems([...reordered, ...missing]);
      }
    } catch {
      // Use default order
    }
  }, [storageKey]);

  const saveOrder = (newItems: NavItem[]) => {
    localStorage.setItem(
      storageKey,
      JSON.stringify(newItems.map((item) => item.id)),
    );
  };

  const handleDrop = (index: number) => {
    if (dragIndex === null || dragIndex === index) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }
    const newItems = [...items];
    const [moved] = newItems.splice(dragIndex, 1);
    newItems.splice(index, 0, moved);
    setItems(newItems);
    saveOrder(newItems);
    setDragIndex(null);
    setDragOverIndex(null);
  };

  return {
    items,
    dragIndex,
    dragOverIndex,
    setDragIndex,
    setDragOverIndex,
    handleDrop,
  };
}

interface NavButtonGroupProps {
  items: NavItem[];
  activePlatform: string;
  onSelect: (id: string) => void;
  dragIndex: number | null;
  dragOverIndex: number | null;
  setDragIndex: (index: number | null) => void;
  setDragOverIndex: (index: number | null) => void;
  handleDrop: (index: number) => void;
}

function NavButtonGroup({
  items,
  activePlatform,
  onSelect,
  dragIndex,
  dragOverIndex,
  setDragIndex,
  setDragOverIndex,
  handleDrop,
}: NavButtonGroupProps) {
  return (
    <>
      {items.map((item, index) => (
        <button
          key={item.id}
          draggable
          onDragStart={() => setDragIndex(index)}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverIndex(index);
          }}
          onDrop={() => handleDrop(index)}
          onDragEnd={() => {
            setDragIndex(null);
            setDragOverIndex(null);
          }}
          onClick={() => onSelect(item.id)}
          className={`group relative z-10 flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-200 ${
            activePlatform === item.id
              ? "bg-jexxxus-pink/15 text-jexxxus-pink"
              : "hover:bg-white/5"
          } ${dragOverIndex === index && dragIndex !== index ? "border border-jexxxus-pink/40" : ""} ${dragIndex === index ? "opacity-40" : ""}`}
          style={{
            color: activePlatform === item.id ? undefined : "var(--text-faint)",
          }}
          title={item.label}
        >
          {item.icon}
          {activePlatform === item.id && (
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
        </button>
      ))}
    </>
  );
}

export default function Sidebar({
  activePlatform,
  onSelect,
  onTerminalToggle,
  terminalOpen,
}: SidebarProps) {
  const mainNav = useReorderableNav(DEFAULT_MAIN_ITEMS, MAIN_ORDER_KEY);
  const utilityNav = useReorderableNav(
    DEFAULT_UTILITY_ITEMS,
    UTILITY_ORDER_KEY,
  );

  return (
    <div
      className="relative flex w-16 flex-col items-center gap-1 border-r pt-10 pb-4"
      style={{
        background: "var(--bg-inset)",
        borderColor: "var(--border-color)",
      }}
    >
      <div className="crt-overlay-local" />
      <div className="grain-overlay-local" />

      <NavButtonGroup
        activePlatform={activePlatform}
        onSelect={onSelect}
        items={mainNav.items}
        dragIndex={mainNav.dragIndex}
        dragOverIndex={mainNav.dragOverIndex}
        setDragIndex={mainNav.setDragIndex}
        setDragOverIndex={mainNav.setDragOverIndex}
        handleDrop={mainNav.handleDrop}
      />

      <div className="flex-1" />

      <NavButtonGroup
        activePlatform={activePlatform}
        onSelect={onSelect}
        items={utilityNav.items}
        dragIndex={utilityNav.dragIndex}
        dragOverIndex={utilityNav.dragOverIndex}
        setDragIndex={utilityNav.setDragIndex}
        setDragOverIndex={utilityNav.setDragOverIndex}
        handleDrop={utilityNav.handleDrop}
      />

      <button
        onClick={onTerminalToggle}
        className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-200 ${
          terminalOpen
            ? "bg-jexxxus-pink/15 text-jexxxus-pink"
            : "hover:bg-white/5"
        }`}
        style={{ color: terminalOpen ? undefined : "var(--text-faint)" }}
        title="JEXXXUS CLI Terminal"
      >
        {Icons.terminal}
      </button>
    </div>
  );
}