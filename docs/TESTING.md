# Testing

## Suites

| Suite | Command | What it covers | Runs in |
| --- | --- | --- | --- |
| Engine tests | `npm test` | 58 tests across 8 files: payload builders, barcode check digits and examples, 14 encodings (known answers and round trips), 13 classical ciphers (published examples, round trips, parameter rules), the pattern detector, the QR inspector, the script matrix, the quiz engine (seeded daily challenge, generated puzzles verified against their own answers, scoring, levels, streaks, achievements), the crypto wrappers (SHA-2, SHA-3, HMAC, PBKDF2 and Argon2id known answers, AES-GCM and ChaCha20-Poly1305 round trips and tamper detection, RSA-OAEP and RSA-PSS), CSV, PDF structure and cross-reference table, and the lesson renderer's escaping | Node 18+ |
| Smoke | `npm run e2e:smoke` | Every route renders; the 3D hero exists; the default code passes its test scan and its PNG decodes back to the URL; an EAN-13 gets its check digit and its PNG decodes; Base64, a Caesar shift, and the detector; SHA-256 of "abc" matches the standard; AES round trip in the browser; a lesson completion adds 20 XP; a quiz answer shows an explanation; the theme switch applies; Ctrl+K finds the quiz; the password has the chosen length; the dock sits at the bottom and the footer clears it; the skip link and the scroll reset work; toasts never block clicks; empty required fields clear the QR byte count; the matrix segmented control stays on one line; no page or console errors | Chromium (Playwright) |
| Features | `npm run e2e:features` | The QR scanner reads an uploaded image and flags a look-alike domain as high risk without opening it; the barcode scanner reads an EAN-13 and verifies its check digit; the bulk QR ZIP contains the PNGs and a report that explains a skipped row; the bulk barcode ZIP contains the image, a label PDF and a report; QR and barcode 3D views appear and switch back; the rotor appears for Caesar; a timed quiz shows its timer; the daily challenge completes, is recorded, and its summary and review agree on the real score; lesson search filters on programmatic input; a lesson demo follows its slider; a file's SHA-256 matches the expected value; data export is JSON; erase clears the store; the app opens offline after installation; no page or console errors | Chromium |
| Accessibility | `npm run e2e:a11y` | axe-core (WCAG 2.x A and AA) on all 18 routes, failing on serious or critical issues. Set `A11Y_THEMES=prism,aurora,paper` to scan all three themes (default: Paper) | Chromium |
| Responsive | `npm run e2e:responsive` | Every route at 320, 390, 844 (landscape), 768, 1024 and 1280 px: no horizontal page overflow, the dock stays pinned to the bottom with named links, and no console errors. At 560 px the lesson sidebar flows above the article instead of sticking over it. Also axe on a phone viewport, including WCAG 2.2 target size, and checks that Paper / On / High are the defaults | Chromium (Playwright) |

Decoding checks inside the smoke and feature suites use `zxing-cpp`, `pillow` and `numpy`. Without them those checks are skipped with a notice.

## Last run (this build)

- Engine tests: 58 of 58 passed.
- Smoke: 50 of 50 checks passed, with no skips (the image decode checks ran), including the route checks for the 18 addresses, the not-found page, the brand logo loading, the footer credits, the dock sitting at the bottom, the footer clearing it, the skip link focusing content without changing route, toasts never blocking clicks, the scroll reset, the empty-field QR byte count, the one-line segmented control, and the image drop zone laying out as a block with its text inside the box.
- Features: 27 of 27 checks passed, with no skips, including the quiz summary and review agreeing on the real score, and lesson search filtering on programmatic input.
- Accessibility: no violations at any impact level on any of the 18 routes, in each of the three themes (Prism, Aurora and Paper).
- Responsive: 36 of 36 checks passed at 320, 390, 844 (landscape), 768, 1024 and 1280 px (routes fit without horizontal overflow, the dock stays pinned to the bottom with named links, no console errors, the lesson sidebar flows above the article at 560 px, phone axe scan clean, and Paper / On / High are the defaults).
- Visual review: the home page, the QR Studio, the Cipher Lab and phone layouts were checked by eye in screenshots, and the
  problems found were fixed. Visual checks are not automated; the suites above do not compare pixels.

## What is not tested yet

- Real phones, tablets and cameras. Headless Chromium has no real camera; the camera paths are tested with uploaded images only.
- Safari (iOS and macOS), Firefox and Samsung Internet. Only Chromium was run.
- Screen readers (NVDA, VoiceOver, TalkBack). The automated scan does not replace them.
- Long sessions, very large CSVs beyond the limits in the code (500 rows), and very large files for hashing (300 MB limit).
- Load time on slow networks.

## Adding a test

Engine behaviour: add a case in the matching file under `tests/engines/`. Browser behaviour: add a `check(...)` call in
`tests/e2e/features.py` or `smoke.py`. Each check prints PASS or FAIL and the suite exits non-zero on failure.
