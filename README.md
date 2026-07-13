<p align="center">
  <img src="src/renderer/src/assets/wing6_orb.png" alt="wing6 orb" width="112" />
</p>

<h1 align="center">JEXXXUS | Desktop</h1>

<p align="center">
  <strong>Your life, your vault; your memories, secured.</strong>
</p>

<p align="center">
  <strong>Latest release: <a href="https://github.com/blxckbooklabs/jexxx.us-desktop/releases/tag/v0.2.12">v0.2.12</a></strong>
</p>

<p align="center">
  <a href="https://github.com/blxckbooklabs/jexxx.us-desktop/releases/latest"><img src="https://img.shields.io/github/v/release/blxckbooklabs/jexxx.us-desktop?label=version&color=ec4899&style=flat-square" alt="Version"></a>
  <a href="https://github.com/blxckbooklabs/jexxx.us-desktop/releases"><img src="https://img.shields.io/github/downloads/blxckbooklabs/jexxx.us-desktop/total?color=ec4899&style=flat-square" alt="Downloads"></a>
  <a href="https://github.com/blxckbooklabs/jexxx.us-desktop/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-ec4899?style=flat-square" alt="License"></a>
  <img src="https://img.shields.io/badge/electron-39-47848f?style=flat-square" alt="Electron">
  <img src="https://img.shields.io/badge/react-19-58c4dc?style=flat-square" alt="React">
</p>

---

**JEXXXUS Desktop** is a native macOS, Windows, and Linux application that
unifies the entire JEXXXUS ecosystem into a single window. No more tab-juggling
between websites — everything is one click away.

## Platforms

| | Platform | What it is |
|---|---|---|
| 📓 | **BLXCKBOOK** | Private vault dashboard (`dxsh.blxckbook.jexxx.us`) |
| 📊 | **NXT.spread** | Memory synthesis dashboard (`dxsh.nxt.jexxx.us`) |
| 💬 | **BLXCKCHAT** | AI agent chat terminal |
| 📺 | **JEXXXUS \| TV** | Biblio-erotic video streaming |
| ✒️ | **VEIL** | Public written erotica |
| 🎵 | **JEXXXUS \| Music** | Kingdom music platform |
| `>_` | **JEXXXUS \| CLI** | Built-in terminal running the full CLI |
| 📚 | **JEXXXUS \| Docs** | Kingdom documentation |
| ⚖️ | **JEXXXUS \| Law** | Terms, privacy, refunds, DMCA |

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

No manual downloads required for existing installs — updates happen in-app via
[GitHub Releases](https://github.com/blxckbooklabs/jexxx.us-desktop/releases).

### 💻 Pull-Out CLI Terminal

Toggle **JEXXXUS \| CLI** from the sidebar to access the full `jexxxus` CLI
without leaving the app. Drag the **JEXXXUS CLI** title strip to snap the panel
to left, right, top, or bottom, or use the arrow dock picker in the terminal
header (pink = active). Resize via the rainbow edge divider. The session
persists when you close the panel.

### 🔍 Per-Platform Zoom

Cmd+, / Cmd− / Cmd+0 adjust zoom on the active platform only. Each app remembers
its own zoom level when you switch tabs.

### 🌓 Theme Sync (Shell ↔ Web)

Bidirectional. The title-bar toggle stays in sync with every platform webview
via a context-isolation bridge (`jexxxus:themechange` / `BroadcastChannel` /
`localStorage`). Change light, dark, or system in any wrapper or the native
toggle — all surfaces update together without flicker loops.

### 🔁 Auth Sync Across Platforms

Sign in or out via Clerk on **any** sub-app and all platform tabs reload
automatically so the shared session applies everywhere. Sync keys off Clerk user
identity (JWT `sub`), not token refresh churn — debounced, no reload storms.

### 📓 BLXCKBOOK / NXT Dashboard Guard

The shell keeps BLXCKBOOK and NXT.spread on their **dxsh.** dashboard hosts. If
Clerk redirects a signed-in session to the public `blxckbook.jexxx.us` or
`nxt.jexxx.us` marketing pages, the desktop app redirects back and re-injects
session cookies.

### ↻ Reload All Tabs

**Cmd+R** / **Ctrl+R** reloads **all** platform webviews at once — the shell
stays open and your selected sidebar tab does not change.

### 🪟 Native Window Controls

- macOS: hidden title bar with traffic light buttons (full-height sidebar)
- Windows/Linux: standard window frame with custom title bar
- Resizable down to 900×600 minimum
- External links automatically open in your default browser

## Download

**[Latest release →](https://github.com/blxckbooklabs/jexxx.us-desktop/releases/latest)**

| Platform | Architecture | Installer |
|----------|--------------|-----------|
| **macOS** | Apple Silicon (M1/M2/M3/M4) | `JEXXXUS-{version}-arm64.dmg` or `.pkg` |
| **macOS** | Intel (x64) | `JEXXXUS-{version}-x64.dmg` or `.pkg` |
| **Windows** | x64 | `JEXXXUS-{version}-x64-setup.exe` |
| **Windows** | ARM64 | `JEXXXUS-{version}-arm64-setup.exe` |
| **Windows** | Portable (x64 / ARM64) | `JEXXXUS-{version}-{arch}-portable.exe` |
| **Linux** | x64 / ARM64 | `JEXXXUS-{version}-{arch}.AppImage` or `.deb` |

### Install notes

> **macOS (DMG):** Open the `.dmg`, drag **JEXXXUS** (wing6 orb icon) to
> Applications. The app appears in the Dock with the same orb icon as
> [jexxx.us](https://jexxx.us). On first launch, right-click → Open if
> Gatekeeper prompts (unsigned/ad-hoc builds).
>
> **macOS (PKG):** Double-click the `.pkg` installer for a guided install to
> `/Applications`.
>
> **Windows:** Run the `-setup.exe` installer. Use the `-portable.exe` build for
> a no-install copy.
>
> **Linux:** `chmod +x JEXXXUS-*.AppImage && ./JEXXXUS-*.AppImage`, or install
> the `.deb` with your package manager.

[![Download for macOS](https://img.shields.io/badge/Download%20for%20macOS-0a0a0f?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/blxckbooklabs/jexxx.us-desktop/releases/latest)
[![Download for Windows](https://img.shields.io/badge/Download%20for%20Windows-0a0a0f?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/blxckbooklabs/jexxx.us-desktop/releases/latest)
[![Download for Linux](https://img.shields.io/badge/Download%20for%20Linux-0a0a0f?style=for-the-badge&logo=linux&logoColor=white)](https://github.com/blxckbooklabs/jexxx.us-desktop/releases/latest)

## Quick Start (for contributors)

### Prerequisites

- **Node.js** 22+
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

### Production build

```bash
npm run build          # typecheck + electron-vite → out/
npm run build:mac:all  # macOS DMG + PKG + ZIP (Intel + Apple Silicon)
npm run build:win      # Windows setup + portable (x64 + ARM64)
npm run build:linux    # Linux AppImage + deb (x64 + ARM64)
```

See [RELEASE.md](RELEASE.md) for the full release workflow and CI details.

## Architecture

```
src/
├── main/                    # Electron main process
├── preload/                 # contextBridge API
├── renderer/                # React UI (sidebar, webviews, terminal, login)
└── shared/                  # Platform URLs, zoom, terminal dock
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Shell | **Electron** 39 |
| Renderer | **React 19** + **Tailwind CSS 4** |
| Build | **electron-vite** + **electron-builder** |
| Auto-update | **electron-updater** (GitHub releases) |
| Auth | **Clerk device flow** (secure.jexxx.us) |
| Terminal | **node-pty** + **xterm.js** |

## Releasing

Push a version tag to trigger multi-platform CI builds and publish a GitHub
Release with all installers:

```bash
# bump version in package.json, add .github/release-notes/vX.Y.Z.md, then:
git tag -a v0.2.12 -m "JEXXXUS | Desktop v0.2.12"
git push origin main --tags
gh release create v0.2.12 --title "JEXXXUS | Desktop v0.2.12" --notes-file .github/release-notes/v0.2.12.md
```

GitHub Actions builds macOS (DMG/PKG), Windows (EXE), and Linux (AppImage/deb)
for **x64** and **ARM64** where applicable. See [RELEASE.md](RELEASE.md).

## License

MIT © JEXXXUS, LLC