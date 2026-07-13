# Releasing JEXXXUS | Desktop

## Release naming

GitHub Release **titles** use the pipe form: `JEXXXUS | Desktop v0.x.x` (e.g.
`JEXXXUS | Desktop v0.2.7`). Release notes files use the same heading:
`## JEXXXUS | Desktop v0.x.x`. Tags stay `v0.x.x` (no pipe).

## Version bump

1. Update `version` in `package.json`.
2. Commit on `main`.
3. Tag and push:

```bash
git tag v0.2.0
git push origin main --tags
```

Pushing a `v*` tag triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which builds all platforms and publishes a GitHub Release with installers attached.

## CI artifacts (per release)

| Platform | Architecture | File |
|----------|--------------|------|
| macOS | Apple Silicon (arm64) | `JEXXXUS-{version}-arm64.dmg` |
| macOS | Apple Silicon (arm64) | `JEXXXUS-{version}-arm64.pkg` |
| macOS | Intel (x64) | `JEXXXUS-{version}-x64.dmg` |
| macOS | Intel (x64) | `JEXXXUS-{version}-x64.pkg` |
| Windows | x64 | `JEXXXUS-{version}-x64-setup.exe` |
| Windows | x64 | `JEXXXUS-{version}-x64-portable.exe` |
| Windows | ARM64 | `JEXXXUS-{version}-arm64-setup.exe` |
| Windows | ARM64 | `JEXXXUS-{version}-arm64-portable.exe` |
| Linux | x64 | `JEXXXUS-{version}-x64.AppImage` |
| Linux | x64 | `JEXXXUS-{version}-x64.deb` |
| Linux | ARM64 | `JEXXXUS-{version}-arm64.AppImage` |
| Linux | ARM64 | `JEXXXUS-{version}-arm64.deb` |

Auto-update manifests (`latest-mac.yml`, `latest.yml`, `latest-linux.yml`) and `.blockmap` files are uploaded alongside installers.

## Local builds (developers)

```bash
npm ci
npm run build:mac:all    # macOS DMG + PKG + ZIP (x64 + arm64)
npm run build:win        # Windows NSIS + portable (x64 + arm64)
npm run build:linux      # Linux AppImage + deb (x64 + arm64)
```

Icons are generated from the [jexxx.us](https://jexxx.us) wing6 orb:

```bash
chmod +x scripts/generate-icons.sh
./scripts/generate-icons.sh
```

## Manual release (fallback)

```bash
gh release create v0.2.0 dist/JEXXXUS-* dist/latest*.yml dist/*.blockmap \
  --title "JEXXXUS | Desktop v0.2.0" \
  --notes-file .github/release-notes/v0.2.0.md
```

## Notarization (optional)

macOS builds are ad-hoc signed by default (`notarize: false` in `electron-builder.yml`). For notarized distribution, set `notarize: true` and provide Apple credentials in CI secrets (`APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`).