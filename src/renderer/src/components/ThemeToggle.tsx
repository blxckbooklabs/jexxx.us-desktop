import { useState, useEffect } from "react";

type Theme = "light" | "dark" | "system";

const THEME_ORDER: Theme[] = ["light", "dark", "system"];
const THEME_LABELS: Record<Theme, string> = {
  light: "Light mode",
  dark: "Dark mode",
  system: "System theme",
};

function SunIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function MonitorIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="14" x="2" y="3" rx="2" />
      <line x1="8" x2="16" y1="21" y2="21" />
      <line x1="12" x2="12" y1="17" y2="21" />
    </svg>
  );
}

const THEME_ICONS: Record<Theme, () => React.ReactElement> = {
  light: SunIcon,
  dark: MoonIcon,
  system: MonitorIcon,
};

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    window.jexxxus.theme.get().then((t: Theme) => {
      if (t) setTheme(t);
    });
    window.jexxxus.theme.onChange((t: Theme) => {
      setTheme(t);
    });
  }, []);

  const cycle = () => {
    const currentIdx = THEME_ORDER.indexOf(theme);
    const next = THEME_ORDER[(currentIdx + 1) % THEME_ORDER.length];
    setTheme(next);
    window.jexxxus.theme.set(next);
  };

  const Icon = THEME_ICONS[theme];
  const nextTheme = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length];

  return (
    <button
      onClick={cycle}
      className="flex h-8 w-8 items-center justify-center rounded-full border transition-all hover:scale-105 active:scale-95"
      style={{
        borderColor: "var(--border-color)",
        background: "var(--bg-surface)",
        color: "var(--text-primary)",
      }}
      aria-label={`${THEME_LABELS[theme]}. Switch to ${THEME_LABELS[nextTheme].toLowerCase()}.`}
      title={`${THEME_LABELS[theme]} — click for ${THEME_LABELS[nextTheme].toLowerCase()}`}
    >
      <Icon />
    </button>
  );
}
