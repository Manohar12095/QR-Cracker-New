# Libraries, fonts and licences

All third-party code is in `vendor/` or `assets/fonts/`. Nothing is loaded from a CDN at runtime.

| Library | File | Version (from the file) | Licence | Used for |
| --- | --- | --- | --- | --- |
| Three.js | `vendor/three.module.min.js` | r160 (`const t="160"`) | MIT (`vendor/LICENSE-three.txt`) | 3D hero, QR card, barcode bars, rotor |
| qr-code-styling | `vendor/qr-code-styling.js` | not printed in the file | MIT (npm package licence) | Styled QR rendering and SVG export |
| qrcode-generator | `vendor/qrcode-generator.js` | not printed in the file (devDependency range ^1.4.4) | MIT (file header) | QR matrices for the hero animation |
| jsQR | `vendor/jsqr.js` | not printed in the file (devDependency range ^1.4.0) | Apache-2.0 (`vendor/LICENSE-jsqr.txt`) | Reading QR codes; the test scan |
| ZXing for JavaScript | `vendor/zxing.min.js` | not printed in the file (devDependency range ^0.21.3) | Apache-2.0 (`vendor/LICENSE-zxing.txt`) | Reading barcodes |
| bwip-js | `vendor/bwip-js.min.js` | 4.11.4 (`VERSION` 2026-05-28) | MIT (project licence) | Barcode rendering |
| JSZip | `vendor/jszip.min.js` | 3.10.2 | MIT or GPL-3.0 (dual, per the header) | ZIP downloads for bulk tools |
| noble (hashes and ciphers) | `vendor/noble-crypto.js` | custom bundle of `@noble/hashes` and `@noble/ciphers`; exact package versions not recorded | MIT (`noble-ciphers` header) | SHA-3, Argon2id, ChaCha20-Poly1305 |
| axe-core | `vendor/axe.min.js` | 4.14.1 | MPL-2.0 | Accessibility tests only (not cached offline) |
| Syne, Space Grotesk, JetBrains Mono | `assets/fonts/*.woff2` | latin subsets from @fontsource | SIL Open Font License 1.1 | Typefaces, self-hosted |
| Lucide (adapted) | `src/app/icons.js` | icon paths adapted for this interface | ISC | Icons |

## Notes

- Where the file does not print a version, the table says so. When you re-vendor, record the exact version of each library here.
- `noble-crypto.js` is a single browser bundle produced earlier from the noble packages. Rebuilding it needs a bundler (for
  example esbuild) with the two packages installed, exposing a global named `Noble`. That build step is not in this repository.
- `package.json` lists the packages with their pinned or ranged versions for reference; the app does not import them at runtime.
- Before publishing, confirm each licence and include the required notices (the licence texts are in `vendor/`).
