# Developer guide

## Layout

```
index.html              the single page: dock, view container, palette, toasts
manifest.webmanifest    installable app metadata and shortcuts
sw.js, sw-assets.js     offline cache (sw-assets.js is generated: npm run sw)
styles/                 tokens.css (themes and scales), base.css, components.css, views.css
src/main.js             boot: routes, shell, ambient particles, service worker
src/engines/            pure logic, no DOM: payloads, formats, encodings, classical, analyzer,
                        inspector, languages, quiz, crypto, csv, pdf, lessons, common
src/app/                router, store, UI helpers, lazy loader, shell (dock/palette/theme),
                        ambient particles, QR and barcode renderers, icon set
src/views/              one module per room; each exports { title, mount(el, ctx) }
src/3d/                 three.js scenes: stage manager, starfield shader, hero, QR card, bars, rotor
src/data/               lessons.json and quiz.json (content, not code)
vendor/                 libraries as browser builds (see docs/LIBRARIES.md)
assets/                 fonts (woff2, self-hosted), icons, sample CSV files
tests/engines/          Node tests for the pure logic (npm test)
tests/e2e/              browser tests with Playwright: smoke, features, a11y
scripts/build-sw.mjs    regenerates sw-assets.js
```

## Running locally

```bash
npm run serve            # python3 http.server on :8080
npm test                 # engine tests (needs Node 18+)
npm run e2e              # browser tests (needs Python 3, playwright, chromium)
```

The browser tests also use `zxing-cpp`, `pillow` and `numpy` to decode images the app produces. Without them the decode
checks are skipped and reported as SKIP.

## Ground rules

- **Engines have no DOM.** Anything that can be tested without a browser goes in `src/engines/` and gets a Node test.
- **Views are lazy.** Each view is loaded only when its route opens. Heavy libraries load through `loadScript` /
  `loadThree` when a view needs them, and only once.
- **No data leaves the device.** Do not add network calls for user data, analytics or remote fonts.
- **Guard async work after navigation.** A view can be replaced while a promise is pending. Keep a reference to the
  element and check `isConnected` before updating it, or use a run counter (see `qr-studio.js`, `barcode-bulk.js`).
- **Respect motion.** Use `motionAllowed()` before starting animation. 3D scenes render one frame when motion is off.
- **Icons must exist.** `icon(name)` records unknown names in `window.__missingIcons`, and the smoke test fails if any are missing.

## Adding a QR content type

1. In `src/engines/payloads.js`, write a builder `function myType(f) { ... }` that returns `{ payload, notes }` or throws
   `PayloadError`. Add it to `BUILDERS`.
2. Add an entry to `QR_TYPES` with `id`, `label`, `group`, `icon`, and `fields` (`name`, `label`, `kind`, `required`,
   `options`, `placeholder`).
3. Add a case to `payloads.test.mjs`: a valid input with its exact payload, and at least one invalid input.

## Adding a barcode format

1. In `src/engines/formats.js`, add an entry to `FORMATS` with `id`, `label`, `group`, `bcid` (the bwip-js symbology name),
   `validate(value)`, `example`, and `hint`. Check digits are verified inside `validate`.
2. Add the format to `MAP` in `src/views/barcode-scan.js` if ZXing can read it, with its ZXing name.
3. Add the example to `formats.test.mjs`: the test already requires every example to validate.

## Adding a classical cipher

1. In `src/engines/classical.js`, add `impl.<id>(text, params, decrypt)` returning `{ output, steps, warnings }`.
2. Add a `CLASSICAL` entry with `params`, `explain`, `example` (text, params, expected output), and `weakness`.
   `classical.test.mjs` checks every example's output and every cipher's round trip.

## Adding a lesson

1. Add an object to `src/data/lessons.json`: `slug`, `level` (beginner, intermediate or advanced), `title`, `minutes`,
   `summary`, `body` and `exercises` (`q`, `a`). The body uses a small markup: paragraphs, `## headings`, `- bullets`,
   fenced code, `` `inline` ``, `**bold**`, and tool links `[[try:/cipher/classical|Label]]`.
   Link targets are mapped in `src/engines/lessons.js` (`ROUTES`).
2. Optional live demo: add an entry to `DEMO` in `src/views/learn.js` (kinds: `encoding`, `classical`, `analyze`, `hash`).
3. The engine tests check that every lesson renders with no raw HTML.

## Adding quiz questions

Add to `questions` in `src/data/quiz.json`: `category` (one of the 8 category ids), `difficulty`, `question`,
`options` (exactly four, all different), `correct` (index 0 to 3), and `explanation`. The quiz tests enforce the shape.
Generated puzzles live in `src/engines/quiz.js` (`GENERATORS`).

## Adding a route

Add a view module with `export default { title, async mount(el, { params, query, go }) { ... return cleanup } }`,
then register it in `src/main.js` with `route('/pattern/:param', () => import('./views/x.js'))`.
The loader must return the **module** (not its default export): the router reads `mod.default`.

## Stored data

All state is in one object under the key `qrlab:v4` (see `src/app/store.js`). Read with `store.get('path.to.value', fallback)`,
write with `store.set(path, value)`, and change several fields at once with `store.update(s => ...)`. Export and erase go
through `store.exportAll()` and `store.clearAll()`. If you add a stored field, document it in docs/PRIVACY.md.

## After changing any file the app loads

Run `npm run sw` so visitors receive the change. The version in `sw-assets.js` is a hash of the files' contents.

## Styling

Colours, type and motion scales are tokens in `styles/tokens.css`. Each theme (`prism`, `aurora`, `paper`) defines the same
variables on `:root[data-theme=…]`. Use the tokens, not literal colours, so the three themes keep working.

## Accessibility checks

Run `npm run e2e:a11y`. It fails on serious or critical axe violations for every route. Keep new controls labelled, keep
focus visible, and do not use colour alone to convey meaning.
