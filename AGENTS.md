# DOX framework — jexxx.us-desktop

## 1. Purpose

Native desktop application that unifies the JEXXXUS ecosystem into a single
window. Integrates BLXCKBOOK, BLXCKCHAT, NXT.spread, JEXXXUS | TV, JEXXXUS |
Music, VEIL, JEXXXUS | Law, JEXXXUS | Docs, and the JEXXXUS CLI with Clerk
authentication and native auto-updates.

## 2. Ownership

Owned by the JEXXXUS desktop engineering team.

## 3. Local Contracts

### Brand Identity

- App name: **JEXXXUS** (all caps, XXX)
- Legal entity: **JEXXXUS, LLC** (comma before LLC)
- Platform labels: **BLXCKBOOK**, **BLXCKCHAT**, **NXT.spread**, **JEXXXUS | TV**,
  **JEXXXUS | Music**, **VEIL**, **JEXXXUS | Law**, **JEXXXUS | Docs** — all
  uppercase as in the style guide
- Pink accent: `#ec4899` (`text-jexxxus-pink` / `bg-jexxxus-pink`)
- Background: `#0a0a0f` (`bg-jexxxus-bg`)
- Surface: `#14141f` (`bg-jexxxus-surface`)

### Architecture

- **Stack:** Electron + electron-vite + React 19 + Tailwind CSS 4
- **Packaging:** electron-builder (DMG/NSIS/AppImage)
- **Auto-updates:** electron-updater from GitHub releases (`blxckbooklabs/jexxx.us-desktop`)
- **Auth:** Clerk device flow via `https://secure.jexxx.us`
- **Terminal:** node-pty spawn of bundled `jexxxus` CLI (`resources/jexxxus-cli` →
  `extraResources/jexxxus-cli` at runtime). Packaged builds use
  `ELECTRON_RUN_AS_NODE=1` on `process.execPath` so the TUI works without a
  system Node install. The bundled CLI must parse `process.argv.slice(2)` (not
  default Commander argv) so the script path is not mistaken for a one-shot
  `[prompt]` — otherwise the panel runs a single LLM turn and exits instead of
  the BLXCKCHAT TUI. Falls back to global `jexxxus` when bundled CLI is absent
  (dev). TUI offers **Install JEXXXUS | CLI** (`npm install -g`) when spawn fails
  and no global CLI is detected.
  - **Gotcha:** node-pty's `spawn-helper` binary needs `+x` after `npm install` (fixed in `postinstall`)
  - **Build:** `npm run bundle:cli` stages sibling `jexxx.us-cli` before packaging (writes `CLI_REV` with git short SHA). **Dev** prefers sibling `../jexxx.us-cli/dist` over staged `resources/jexxxus-cli` so local CLI edits apply without rebundling.
  - **MAMAbase (embedded CLI):** Public `SUPABASE_URL` + `SUPABASE_ANON_KEY` only
    (`src/shared/kingdom-env.ts` — same anon key as dashboard web bundles; RLS
    scopes data). Injected into the PTY env + `resources/jexxxus-cli/.env`.
    Never bundle `SUPABASE_KEY` (service role). Desktop auth mirrors Clerk tokens
    to `~/.jexxxus/credentials.json` for `loadCredentials()` in the CLI.
  - **Clipboard:** Dye `useSelection().copy()` emits OSC 52 with ST (`ESC \`)
    termination; CLI `tui-snapshot.ts` uses BEL in embedded mode. Main-process
    `src/shared/terminal-osc52.ts` strips both from PTY output and writes via
    `electron.clipboard` (not xterm — it does not apply OSC 52).

### Process Structure

```
src/
├── main/           # Electron main process
│   ├── index.ts    # App entry, window creation
│   ├── window.ts   # BrowserWindow config
│   ├── updater.ts  # electron-updater lifecycle
│   ├── auth.ts     # Clerk device flow (secure.jexxx.us API)
│   ├── terminal.ts # CLI process spawn/IPC
│   └── ipc/        # IPC handler registration
├── preload/        # Context bridge (renderer API)
│   ├── index.ts    # contextBridge.exposeInMainWorld
│   └── index.d.ts  # Type declarations for renderer
├── renderer/       # React UI
│   ├── index.html
│   └── src/
│       ├── App.tsx             # Root layout
│       ├── main.tsx            # React entry
│       ├── index.css           # Tailwind + theme
│       └── components/
│           ├── Sidebar.tsx         # Platform navigation
│           ├── UpdateIndicator.tsx # Auto-update status button
│           ├── PlatformView.tsx    # Webview wrapper
│           ├── TerminalPanel.tsx   # Pull-out CLI terminal
│           └── LoginScreen.tsx     # Clerk auth gate
│       └── hooks/
│           └── usePlatformZoom.ts  # Per-platform zoom state + webview apply
└── shared/         # Constants shared between main/preload/renderer
    ├── constants.ts
    ├── platform-zoom.ts    # Zoom limits + localStorage persistence
    ├── terminal-dock.ts    # Dock orders, flex layout, rainbow guide
    └── sidebar-reorder.ts  # Sidebar drag insert-line geometry
```

### Auto-Update Policy

- `electron-updater` checks GitHub releases on app launch + every 30 minutes
- Renderer shows "Up to date" (green) or "Update now" (pink) in top-right. On
  `electron-updater` errors, main process falls back to GitHub Releases API
  semver compare; if installed ≥ latest tag, shows "Up to date" (not "Update failed")
- User clicks → download with progress bar → "Restart to update" →
  `autoUpdater.quitAndInstall()`
- **No manual downloads** — updates happen natively within the app
- Publishing: push `v*` tag → GitHub Actions (`.github/workflows/release.yml`)
  builds macOS DMG/PKG, Windows EXE, Linux AppImage/deb for x64 + ARM64 →
  publishes GitHub Release → users auto-update via electron-updater
- **Release title:** `JEXXXUS | Desktop v0.x.x` (pipe separator; tag remains `v0.x.x`)

### Pre-auth branding

- Session-check splash and `LoginScreen` show the floating **wing6 orb** (`assets/wing6_orb.png`, same asset as [jexxx.us](https://jexxx.us) hero + favicon) centered above the JEXXXUS wordmark with `animate-orb-float` and pink drop-shadow.

### Native app icon & name

- **Dock / taskbar / Applications icon:** `build/icon.icns` (macOS), `build/icon.ico` (Windows), `build/icon.png` (Linux) — generated from `jexxx.us/public/images/wing6_orb.png` via `scripts/generate-icons.sh`.
- **Installed app name:** `JEXXXUS` (`productName` in `electron-builder.yml`; bundle `JEXXXUS.app` on macOS). DMG drag target shows **JEXXXUS** → Applications.

### Auth Flow

1. On launch, main process restores Clerk session from
   `safeStorage`-encrypted `userData/auth-session.bin` (macOS Keychain via
   Electron — no `keytar` native module). Migrates legacy `auth-session.json`.
   Falls back to `~/.jexxxus/credentials.json` if the user already authenticated
   via JEXXXUS | CLI. Expired tokens refresh via `POST /api/auth/cli/token`
   before the window mounts.
2. If none → LoginScreen with "Sign in with JEXXXUS" button
3. Click → POST `/api/auth/cli/device/start` to secure.jexxx.us → get userCode
4. Opens `secure.jexxx.us/auth/cli?code=XXX` in default browser
5. App polls `/api/auth/cli/poll` every 2s → receives Clerk JWT on approval
6. JWT persisted via `safeStorage` → Clerk cookies injected into
   `session.defaultSession` (`__session` + `__clerk_db_jwt` on all platform
   origins) → webviews load with user context. Logout clears encrypted session
   file and Clerk cookies.
7. Auth browser step uses `shell.openExternal` (not renderer `window.open`); shell mounts only after `consumed` poll + staged webview load (`partition="persist:default"`)

### Platform Webviews

Each platform loads in an Electron `<webview>` tag. The renderer mounts webviews
from `PLATFORMS` in `src/shared/constants.ts` (`RENDERER_PLATFORMS` in
`lib/platforms.ts`) — not from `window.jexxxus.platforms.list()`, so Law/Docs
webviews always exist even when preload is stale in dev.

**Main sidebar (top):**

- BLXCKBOOK → `https://dxsh.blxckbook.jexxx.us`
- NXT.spread → `https://dxsh.nxt.jexxx.us`
- BLXCKCHAT → `https://blxckchat.jexxx.us/chat`
- JEXXXUS | TV → `https://tv.jexxx.us`
- VEIL → `https://veil.jexxx.us`
- JEXXXUS | Music → `https://music.jexxx.us`
- JEXXXUS | Bible → `https://bible.jexxx.us`

**Bottom sidebar (CLI, Docs, Law — all reorderable):**

- JEXXXUS | CLI terminal icon (hover label `JEXXXUS | CLI`; same panel toggle as before)
- JEXXXUS | Docs → `https://docs.jexxx.us` (favicon from `docs.jexxx.us`)
- JEXXXUS | Law → `https://law.jexxx.us` (favicon from `law.jexxx.us`)

Default bottom order (top → bottom): CLI, Docs, Law. Drag any icon ~4px to
reorder within its pane; order persists in `jexxxus-desktop-sidebar-bottom-order`
(main platforms use `jexxxus-desktop-sidebar-order`). Pointer-based reorder
(Electron HTML5 drag is unreliable). While dragging, a thin VHS rainbow insert
line (`SidebarReorderGuide`, same strip as terminal dock preview) shows the
drop position in both sidebar panes.

External links open in the default browser (not in-app).

**Layout (do not regress):** Platform host uses `flex-1 basis-0 min-h-0` flex chain (proven `0288ecc` pattern). All platforms stay mounted; inactive views use `visibility:hidden` (not `display:none`) so guest viewports keep sizing. Every `<webview>` gets explicit pixel `width`/`height` from `ResizeObserver` plus `dom-ready`/`did-attach` hooks; guest pages receive injected `html,body { height:100% }` CSS.

**Per-platform zoom:** Cmd+=, Cmd+-, Cmd+0, Cmd+, and Cmd+. adjust zoom on the **active sidebar platform only** (not the shell). Main process (`platform-zoom.ts`) captures shortcuts on every `webContents` (including `<webview>` guests) and forwards `platform-zoom:shortcut` to the renderer; the renderer updates `localStorage` (`jexxxus-platform-zoom`) and applies `setZoomFactor()` on the `<webview>` tag directly (reliable for all platforms, including post-auth redirects to `blxckbook.jexxx.us` / `nxt.jexxx.us`). Stored zoom is re-applied on every tab switch (`activePlatform` in the apply effect). Guest registration in main is a backup for `set-active` / `sync-map`.

**Theme sync:** Bidirectional. Native toggle writes `jexxxus-theme` to every origin in `PLATFORM_ORIGINS` and silently injects into mounted `<webview>` guests (no `jexxxus:themechange` echo on app push; inject updates `__JEXXXUS_THEME_POLL_LAST__` to avoid poll echo). Web → app: `webview-theme` preload exposes `__JEXXXUS_DESKTOP_THEME__`; guest page hook (`theme-bridge-hook.ts`) bridges `jexxxus:themechange` / `BroadcastChannel` / localStorage poll across context isolation → `theme:report-from-web`. Renderer polls active guest `localStorage` every 600ms as backup. Main watches `.jexxx.us` `jexxxus-theme` cookie with 2s suppress after app writes. Tab activate pulls guest theme only when it differs from shell; otherwise pushes shell theme once per webview (`WeakMap` dedupe).

**Auth sync across webviews:** Main `platform-auth-sync.ts` watches Clerk **user identity** (JWT `sub` from `__session` / `__clerk_db_jwt`; not token refresh churn) on `.jexxx.us`. Cookie-driven sync has 5s startup grace + 4s cooldown. App login/logout calls `notifyPlatformAuthSync` (forced). Debounced 800ms → `platform-auth:sync` → renderer reloads all **loaded** webviews. Stagger webview `src`: active platform first, remaining platforms after 2.5s. **BLXCKBOOK / NXT dashboard guard:** `platform-dashboard-guard.ts` redirects stray `blxckbook.jexxx.us` / `nxt.jexxx.us` navigations back to `dxsh.*` when the shell session is active; `auth:sync-cookies` re-injects Clerk cookies on dashboard `dom-ready`. Ignore webview `did-fail-load` `-3` (ERR_ABORTED) during reload.

**Cmd+R reload:** Main process (`platform-reload.ts`) intercepts Cmd/Ctrl+R on shell + guest `webContents`, `preventDefault`s the shell reload, and reloads **every** mounted platform guest at once. Renderer fallback (`reload-all-platforms`) covers staggered guests not yet registered in main. Active tab does not change (`jexxxus-active-platform` localStorage).

### CLI Terminal

- Pull-out panel (toggle via sidebar terminal icon); dock to **right**, **left**, **top**, or **bottom**
- **Session persistence:** closing the panel hides it without killing the PTY or xterm buffer; reopening resumes the live CLI session. Only `/reset` (in the CLI TUI) or **Restart** (after a crash) or **logout** starts fresh
- Drag the **JEXXXUS CLI** header to snap the panel to any screen edge (`useTerminalLayoutInteraction` — pointer capture on header/resize handle, not window `mouseup`); VHS rainbow split-line previews drop zone; position persists in `localStorage`. Resize handle uses 12px hit target (`w-3`/`h-3`) with 4px visible strip.
- Terminal uses a **stable CSS Grid cell** (`key="jexxxus-cli-terminal"`) so dock changes never remount the PTY (prevents flicker)
- Edge resize handle adjusts width (left/right) or height (top/bottom); size persists in `localStorage`
- Spawns the `jexxxus` CLI binary via node-pty (node + script path)
- Streams stdout/stderr to renderer via IPC (with ANSI sequences preserved for xterm.js)
- All PTY → renderer IPC uses `sendToRenderer()` with `isDestroyed()` guards; PTY is killed on window `closed` or when send fails (prevents main-process crash)
- Keystrokes use fire-and-forget `terminal:write` IPC (not invoke) so blessed TUI input stays responsive
- **Dual input:** CLI panel and active webview are both clickable while the terminal is open. `terminal:set-active(true)` only when the user clicks the CLI; webviews call `setActive(false)` on click/focus so platform shortcuts (Cmd+K, `/`, etc.) route to the guest. `before-input-event` reclaims shell focus only while CLI is the active input target
- Uses `@xterm/xterm` in the renderer for proper terminal emulation (ANSI escape code rendering)
- ResizeObserver on xterm container only; defer `term.open()` until the host has non-zero bounds (`waitForNonZeroSize`); `burstFit()` on first open and dock/size changes; skip PTY resize until container ≥ 80×40px
- Main-process `terminal:resize` IPC debounced (32ms) with last-applied deduplication
- `allowTransparency: false` on xterm; `.terminal-panel-host` / `.terminal-xterm-host` use CSS `contain` + `isolation` to stabilize repaints during dock/resize
- No aggressive `attachCustomKeyEventHandler` refocus on every key; focus reclaim in `window.ts` only when shell has lost focus

## 4. Work Guidance

- Follow the root `AGENTS.md` for brand spelling rules (JEXXXUS, wing6, BLXCKBOOK)
- Build: `npm run build` (typecheck + electron-vite build)
- Dev: `npm run dev` (electron-vite dev)
- Package: `npm run build:mac` / `build:win` / `build:linux`
- Reference app: `hermes-desktop` (electron-vite + electron-builder pattern)
- After changes: push to GitHub (auto-deploy via Vercel is not applicable;
  users get updates via electron-updater from GitHub releases)

### Known Issues

- **node-pty permissions:** After `npm install`, `node-pty` prebuilds (`spawn-helper`, `pty.node`) sometimes lack execute permission on macOS. `postinstall` runs `chmod +x` to fix this. If `posix_spawnp failed` errors occur, check permissions manually:
  `chmod +x node_modules/node-pty/prebuilds/darwin-arm64/spawn-helper node_modules/node-pty/prebuilds/darwin-arm64/pty.node`
- **Webviews:** See Platform Webviews section above. Regression introduced at `a39e4cb` (narrow strip); fixed in `1c98eda`. When the CLI panel is open, webviews get `pointer-events: none` and blur on focus so keyboard input reaches xterm/Dye.
- **Per-platform zoom:** Do not restore global shell zoom in `window.ts`; zoom is per active `<webview>` only.

## 5. Verification

- `npm run typecheck` passes (node + web)
- `npm run build` produces `out/main`, `out/preload`, `out/renderer`
- App launches with sidebar, webview, terminal panel, and update indicator
- Auto-updater shows "Up to date" in dev, checks GitHub in production

## 6. Child DOX Index

- (None)

## 7. Milestones

- **M1 (current):** Shell + webviews + CLI terminal + auth + auto-update
- **M2:** Offline BLXCKBOOK bundle + TV/VEIL download caching + node-pty terminal
- **M3:** NXT local Supabase + Music local audio + BLXCKCHAT local model integration
