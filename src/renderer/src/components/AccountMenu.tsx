import { useState, useEffect } from "react";

interface AccountMenuProps {
  onLogout: () => void;
}

interface Session {
  authenticated?: boolean;
  email?: string;
  fullName?: string;
  imageUrl?: string | null;
}

export default function AccountMenu({ onLogout }: AccountMenuProps) {
  const [session, setSession] = useState<Session>({});
  const [open, setOpen] = useState(false);

  useEffect(() => {
    window.jexxxus.auth.getSession().then((s: Session | null) => {
      if (s) setSession(s);
    });
  }, []);

  const handleLogout = async () => {
    setOpen(false);
    try {
      await window.jexxxus.auth.logout();
    } catch {
      // ignore
    }
    onLogout();
  };

  const initial = (session.fullName || session.email || "U")[0]
    ?.toUpperCase()
    .slice(0, 1);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-jexxxus-pink/15 text-jexxxus-pink transition-all hover:bg-jexxxus-pink/25"
        title={session.email ?? "JEXXXUS Account"}
      >
        {session.imageUrl ? (
          <img
            src={session.imageUrl}
            alt=""
            className="h-full w-full rounded-full object-cover"
          />
        ) : (
          <span className="font-extended text-xs">{initial}</span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute right-0 top-10 z-50 w-56 rounded-xl border py-2 shadow-xl"
            style={{ background: "var(--bg-surface)", borderColor: "var(--border-color)" }}
          >
            <div className="px-3 py-2">
              <div className="truncate text-xs font-medium" style={{ color: "var(--text-primary)" }}>
                {session.fullName || "JEXXXUS User"}
              </div>
              <div className="mt-0.5 truncate text-[10px]" style={{ color: "var(--text-faint)" }}>
                {session.email}
              </div>
            </div>
            <div className="mx-2 my-1 h-px" style={{ background: "var(--border-color)" }} />
            <button
              onClick={() => {
                setOpen(false);
                window.open("https://secure.jexxx.us", "_blank");
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-white/5"
              style={{ color: "var(--text-primary)" }}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
              Manage account
            </button>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Log out
            </button>
          </div>
        </>
      )}
    </div>
  );
}
