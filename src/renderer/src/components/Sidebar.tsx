
interface SidebarProps {
  activePlatform: string;
  onSelect: (id: string) => void;
  onTerminalToggle: () => void;
  terminalOpen: boolean;
}

const NAV_ITEMS = [
  { id: "blxckbook", label: "BLXCKBOOK", icon: "📓" },
  { id: "blxckchat", label: "BLXCKCHAT", icon: "💬" },
  { id: "nxt", label: "NXT.spread", icon: "📊" },
  { id: "tv", label: "JEXXXUS | TV", icon: "📺" },
  { id: "music", label: "JEXXXUS | Music", icon: "🎵" },
  { id: "veil", label: "VEIL", icon: "✒️" },
];

export default function Sidebar({
  activePlatform,
  onSelect,
  onTerminalToggle,
  terminalOpen,
}: SidebarProps) {
  return (
    <div className="flex w-16 flex-col items-center gap-2 border-r border-jexxxus-border bg-[#0d0d15] py-4">
      {/* JEXXXUS logo mark */}
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-jexxxus-pink to-purple-600 text-xs font-bold text-white shadow-lg shadow-jexxxus-pink/20">
        JX
      </div>

      {/* Platform nav */}
      {NAV_ITEMS.map((item) => (
        <button
          key={item.id}
          onClick={() => onSelect(item.id)}
          className={`group relative flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-200 ${
            activePlatform === item.id
              ? "bg-jexxxus-pink/15 text-jexxxus-pink"
              : "text-white/40 hover:text-white/80 hover:bg-white/5"
          }`}
          title={item.label}
        >
          <span className="text-lg">{item.icon}</span>
          {activePlatform === item.id && (
            <span className="absolute left-0 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-full bg-jexxxus-pink" />
          )}
          {/* Tooltip */}
          <span className="pointer-events-none absolute left-12 z-50 whitespace-nowrap rounded-md bg-jexxxus-surface px-2 py-1 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
            {item.label}
          </span>
        </button>
      ))}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Terminal toggle */}
      <button
        onClick={onTerminalToggle}
        className={`flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-200 ${
          terminalOpen
            ? "bg-jexxxus-pink/15 text-jexxxus-pink"
            : "text-white/40 hover:text-white/80 hover:bg-white/5"
        }`}
        title="JEXXXUS CLI Terminal"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      </button>
    </div>
  );
}
