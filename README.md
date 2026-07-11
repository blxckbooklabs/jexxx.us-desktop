# JEXXXUS | Desktop

<p align="center">
  <strong>Your life, your vault; your memories, secured.</strong>
</p>

<p align="center">
  <a href="https://github.com/blxckbooklabs/jexxx.us-desktop/releases"><img src="https://img.shields.io/github/v/release/blxckbooklabs/jexxx.us-desktop?label=version&color=ec4899&style=flat-square" alt="Version"></a>
  <a href="https://github.com/blxckbooklabs/jexxx.us-desktop/releases"><img src="https://img.shields.io/github/downloads/blxckbooklabs/jexxx.us-desktop/total?color=ec4899&style=flat-square" alt="Downloads"></a>
  <a href="https://github.com/blxckbooklabs/jexxx.us-desktop/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-ec4899?style=flat-square" alt="License"></a>
  <img src="https://img.shields.io/badge/electron-39-47848f?style=flat-square" alt="Electron">
  <img src="https://img.shields.io/badge/react-19-58c4dc?style=flat-square" alt="React">
</p>

---

**JEXXXUS Desktop** is a native macOS, Windows, and Linux application that
unifies the entire JEXXXUS ecosystem into a single window. No more tab-juggling
between six different websites — everything is one click away.

## Platforms

| | Platform | What it is |
|---|---|---|
| 📓 | **BLXCKBOOK** | Private vault — contacts, journals, timeline |
| 💬 | **BLXCKCHAT** | AI agent chat terminal |
| 📊 | **NXT.spread** | Memory synthesis dashboard |
| 📺 | **JEXXXUS \| TV** | Biblio-erotic video streaming |
| 🎵 | **JEXXXUS \| Music** | Kingdom music platform |
| ✒️ | **VEIL** | Public written erotica |
| `>_` | **JEXXXUS CLI** | Built-in terminal running the full CLI |

## Features

### 🔒 Clerk Authentication via secure.jexxx.us

Sign in once with your JEXXXUS account. The app uses the Clerk device
authorization flow through `https://secure.jexxx.us` — your session is cached
and persists across restarts.

### 🚀 Native Auto-Updates

The app checks for new versions on launch and every 30 minutes. When an update
is available:

1. A pink **"Update now"** button appears in the top-right corner
2. Click it to download — a **progress bar** shows real-time download status
3. When ready, click **"Restart to update"** — the app updates and restarts

No manual downloads, no browser tabs — updates happen completely in-app.


### 💻 Pull-Out CLI Terminal

Toggle the built-in terminal from the sidebar to access the full
**JEXXXUS CLI** (`jexxxus`) without leaving the app. Run `auth`, `blxckchat`,
`doctor`, and all other CLI commands in a dedicated panel.

### 🪟 Native Window Controls

- macOS: hidden title bar with traffic light buttons (full-height sidebar)
- Windows/Linux: standard window frame with custom title bar
- Resizable down to 900×600 minimum
- External links automatically open in your default browser

## Download

[![Download for macOS](https://img.shields.io/badge/Download%20for%20macOS-0a0a0f?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/blxckbooklabs/jexxx.us-desktop/releases/latest)
[![Download for Windows](https://img.shields.io/badge/Download%20for%20Windows-0a0a0f?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/blxckbooklabs/jexxx.us-desktop/releases/latest)
[![Download for Linux](https://img.shields.io/badge/Download%20for%20Linux-0a0a0f?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/blxckbooklabs/jexxx.us-desktop/releases/latest)

> **macOS:** Download the `.dmg`, open it, and drag JEXXXUS to your Applications folder.
>
> **Windows:** Download the `.exe` setup and run the installer.
>
> **Linux:** Download the `.AppImage`, make it executable (`chmod +x`), and run it.

## Quick Start (for contributors)

### Prerequisites

- **Node.js** 20+
- **npm** 10+

### Setup

```bash
git clone https://github.com/blxckbooklabs/jexxx.us-desktop.git
cd jexxx.us-desktop
npm install
```

### Development

```bash
npm run dev
```

This starts the app in development mode with hot-reload for the renderer.

### Production Build

```bash
npm run build
```

Output goes to `out/` — the electron-vite build produces `out/main/index.js`,
`out/preload/index.js`, and `out/renderer/index.html`.

### Package for Distribution

```bash
# macOS DMG
npm run build:mac

# Windows NSIS installer + portable
npm run build:win

# Linux AppImage + deb
npm run build:linux
```

## Architecture

```
src/
├── main/                    # Electron main process
│   ├── index.ts             # App entry, window creation
│   ├── window.ts            # BrowserWindow configuration
│   ├── updater.ts           # Auto-update (electron-updater)
│   ├── auth.ts              # Clerk device flow (secure.jexxx.us)
│   ├── terminal.ts          # JEXXXUS CLI process management
│   └── ipc/index.ts         # IPC handler registration
├── preload/
│   ├── index.ts             # contextBridge API surface
│   └── index.d.ts           # Type declarations
├── renderer/
│   ├── index.html           # Shell HTML
│   └── src/
│       ├── App.tsx          # Root layout
│       ├── main.tsx         # React entry point
│       ├── index.css        # Tailwind + theme
│       └── components/
│           ├── Sidebar.tsx         # Platform navigation
│           ├── UpdateIndicator.tsx # Auto-update badge
│           ├── PlatformView.tsx    # Webview wrapper
│           ├── TerminalPanel.tsx   # Pull-out CLI terminal
│           └── LoginScreen.tsx     # Clerk auth gate
└── shared/
    └── constants.ts         # Platform URLs and configuration
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Shell | **Electron** 39 |
| Renderer | **React 19** + **Tailwind CSS 4** |
| Build | **electron-vite** + **electron-builder** |
| Auto-update | **electron-updater** (GitHub releases) |
| Auth | **Clerk device flow** (secure.jexxx.us) |
| Terminal | child_process spawn of `jexxxus` CLI |

## Security

- **Context isolation** enabled (`contextIsolation: true`)
- **Node integration** disabled (`nodeIntegration: false`)
- **Sandbox** enabled (`sandbox: false` — required for `webviewTag`)
- Preload script exposes a minimal, typed API surface via `contextBridge`
- Auth tokens are cached in memory; keychain storage planned for M2

## Auto-Update Publishing

To publish a new release:

```bash
npm run build:mac
```

This creates a `.dmg` in `dist/`. Then create a GitHub release:

```bash
gh release create v0.1.0 dist/*.dmg dist/*.zip --title "v0.1.0"
```

Once published, all existing JEXXXUS Desktop installations will detect the new
version and show the **"Update now"** button on next check.

## License

MIT © JEXXXUS, LLC
