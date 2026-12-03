# Architecture

## Principles

1. **Static and self-contained.** No server, no build step at runtime, no accounts, no database.
2. **Pure engines.** The logic for codes, ciphers, checks and quizzes is written without DOM access, so it can be tested in Node.
3. **Load what is needed.** Views and heavy libraries load when a route opens, not at start-up.
4. **Honest outputs.** Every check reports its basis (a decode, a check digit, a heuristic, a guess).

## Layers

```
┌──────────────────────────────────────────────────────────────┐
│ index.html · styles/*.css (tokens, themes, components)        │
├──────────────────────────────────────────────────────────────┤
│ src/main.js  → routes, shell, ambient particles, SW register  │
├──────────────────────────────────────────────────────────────┤
│ src/views/*  (lazy modules: home, qr-*, barcode-*, cipher,   │
│               learn, quiz, tools, settings, about)            │
├───────────────────────────────┬──────────────────────────────┤
│ src/app/* (router, store, ui, │ src/3d/* (stage, starfield,  │
│  loader, shell, renderers)    │  hero, QR card, bars, rotor) │
├───────────────────────────────┴──────────────────────────────┤
│ src/engines/* (pure logic, Node-tested)                       │
├──────────────────────────────────────────────────────────────┤
│ vendor/* (three, qr-code-styling, bwip-js, jsQR, ZXing,       │
│           JSZip, noble) · assets/* · src/data/*.json          │
└──────────────────────────────────────────────────────────────┘
```

## Request flow

1. The browser loads `index.html`, the styles, and `src/main.js` (a module).
2. `main.js` registers routes, starts the shell (dock, theme, palette, shortcuts) and the ambient canvas, and starts the router.
3. The router reads the hash (`#/qr/scan`), loads the matching view module, and calls `mount`. Each mount returns a
   cleanup function, which runs before the next view.
4. A view calls engines directly and renders into its element. Libraries load on demand (`loadScript`).

## Example: a styled QR code

```
form fields ──buildPayload(type, fields)──▶ payload text / error
payload + style ──renderQr──▶ qr-code-styling (PNG blob) ──▶ canvas ──compose(frame, label)──▶ canvas
canvas ──decodeCheck──▶ jsQR on the finished image ──▶ pass / fail with a reason
canvas ──readabilityChecks──▶ advice list
export: canvas → PNG / JPEG ; SVG from qr-code-styling ; PDF from pdf.js (one JPEG page)
```

## Storage

One key in `localStorage` (`qrlab:v4`), read once into memory and written after each change. Storage errors (full, private
mode) are caught; the app keeps working for the session. History is kept only while `settings.history` is on.

## Offline

`sw.js` precaches every file listed in `sw-assets.js` on install (versioned by the content hash), removes older caches on
activation, serves navigations network-first with the cached shell as fallback, and serves other same-origin GETs
cache-first with a background refresh. The app keeps no data on the server, so nothing needs syncing.

## 3D

- One WebGL renderer per canvas (`src/3d/scene.js`). Rendering pauses when the canvas is off-screen, the tab is hidden,
  or motion is off. With motion off, one static frame is drawn.
- Pixel ratio is capped (1.75). Scenes are created when their view opens and disposed when it closes.
- The starfield is a small custom shader (additive points, pointer-reactive).
- If WebGL is unavailable, the view shows a message and the 2D tools still work.

## File sizes as shipped (uncompressed, not measured under load)

- Three.js 670 KB, bwip-js 1.1 MB, ZXing 336 KB, jsQR 257 KB, JSZip 98 KB, qrcode-generator 57 KB, qr-code-styling 48 KB,
  noble bundle 31 KB.
- Loading is on demand: the home page fetches Three.js and the QR matrix library only when the hero starts; each other view
  fetches only the libraries it uses. Load times have not been measured on real networks.

## Where state lives

| State | Where | Lifetime |
| --- | --- | --- |
| Current QR style and content | module variable in `qr-studio.js` | until reload |
| RSA key pairs (Cipher Lab) | closure in `cipher.js` | until the page is left |
| Settings, history, progress, quiz, products | `localStorage` (`qrlab:v4`) | until erased |
| Camera stream | `qr-scan.js` / `barcode-scan.js` | while the page is open |
