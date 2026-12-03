# Changelog

## 4.0.3: reference landing composition

### Changed

- The hero now follows the reference image: a compact four-line display headline set in Archivo Black, with
  "Keep your" in a teal-to-blue gradient and "privacy." in a blue-to-magenta gradient.
- The 3D specimen stage, the three actions, the icon chips and the privacy note now share the right column, so the
  left column is purely editorial: eyebrow, headline and description.
- Removed the status bar and badge from the stage; a single caption inside the card explains the click and drag.
- The three feature chips sit on one row at desktop widths and the hero fills the first screen, keeping the
  marquee below the fold.
- Added Archivo Black (SIL Open Font License) as the hero display face; every other heading still uses Syne.

## 4.0.2: landing page refresh and QA fixes

### Changed

- The home page is now an editorial landing page: a public-lab badge, a tighter four-line display headline with a
  gradient second line, icon feature chips, a privacy note, and the 3D QR field in a framed specimen stage with a
  live-status row, a pulsing indicator and a bottom hint bar.
- The feature marquee is contained to the page width with a soft edge fade, so it no longer peeks past the dock.

### Fixed

- The quiz summary counted the correct answer's index instead of whether the answer was right, so a round could
  report `4 of 5 correct` when only one answer matched. The summary, review and XP now agree.
- On narrow screens the lesson sidebar stayed sticky and pinned itself over the article, swallowing clicks on the
  exercises and the Previous/Next and complete buttons. It now flows above the article.
- Clearing a required QR field left the previous payload's byte count in the preview panel; it is cleared with the
  rest of the preview now.
- Toasts no longer intercept pointer events, so they cannot block the buttons underneath them; at most three stack
  and they dismiss sooner.
- Hash navigation now scrolls to the top of the new page instead of keeping the previous page's offset.
- Lesson search filters on the `input` event and repaints only the results grid, so typing, paste and programmatic
  fills all work and the search box keeps its focus.
- The script-matrix segmented control no longer wraps onto two lines.
- Page and footer spacing give the bottom dock more clearance.

## 4.0.1: bottom dock and UI fixes

### Changed

- The navigation dock now sits at the bottom on every screen, styled as a floating control deck: a nested rail,
  a raised gradient pill for the current page, a glow tick, and a divider before the search, theme and settings tools.
- Page, footer, toast and scroll spacing now clear the bottom dock.

### Fixed

- Image drop zones rendered as inline labels, so their dashed border and padding collapsed and the text overlapped.
  They now lay out as full-width blocks.
- Camera start failures now report the real reason (no camera, permission refused, camera busy, insecure page) and
  show a "Use an image" button that scrolls to and focuses the drop zone.
- Starting a camera with an unavailable facing mode now retries with the default camera.
- The "Skip to content" link changed the hash to `#view` and showed the not-found page; it now focuses the page
  container without navigating.
- Clicking a drop zone no longer risks opening the file picker twice.
- Switching pages while a debounced preview was pending could throw on removed DOM; the router now swaps in a fresh
  view container, so stale timers write to a detached tree instead of missing nodes.

## 4.0.0: public static edition

This edition replaces the earlier Flask application. The earlier code remains in the repository history
(last commit on `feature/full-platform` was `c03e8c1`).

### Removed

- Admin control center, owner login and the single-password gate.
- Database integration (SQLite and the planned Supabase layer) and all server-side storage.
- User tracking, sign-in, accounts and e-mail notifications.
- Dynamic QR codes, because editing a printed code needs server storage.
- The leaderboard, because it needs a server.
- Server-side bulk import (replaced by in-browser bulk tools).
- The Antigravity and Supabase handoff prompt for this edition: it is superseded, because the new edition needs no backend.
  A backend would be a separate project if accounts or cloud sync are wanted later.

### Added

- 3D: a QR-code hero built from glass cubes that morphs between codes; a 3D QR card; extruded 3D barcode bars;
  rotor diagrams for shift ciphers; a shader starfield; all paused when off-screen or when motion is reduced.
- Three themes (Prism, Aurora, Paper) with a shared token system.
- Floating dock, command palette (Ctrl+K), keyboard shortcuts, installable app with offline support.
- QR: 21 content types, six style presets, logos, frames and labels, test scan, readability advice, 3D preview, PNG/JPG/SVG/PDF export.
- Barcodes: 14 formats with check digits and validation, label sizes, PDF and 300-dpi PNG labels, saved products with stock.
- Scanners for QR and barcodes from camera, image or paste; a link inspector that never opens links.
- Bulk QR and bulk barcodes: CSV to ZIP with a report and optional label sheet PDF.
- Cipher Lab: 13 encodings, 13 classical ciphers with worked examples, weaknesses and step notes; modern cryptography in the
  browser (hashes, HMAC, PBKDF2, Argon2id, AES-GCM, ChaCha20-Poly1305, RSA-OAEP, RSA-PSS); pattern detector; script matrix.
- Learning Centre: 19 lessons, live demos, exercises, bookmarks and progress.
- Quiz: practice, timed mode, daily challenge, XP and levels, streaks, 11 achievements, generated puzzles.
- Tools: password generator, file hashes, base converter, text statistics.
- Settings: theme, motion, particles, on-device history, download and erase of local data.
- Tests: 58 engine tests (Node) and browser suites for smoke, features and accessibility.

### Fixed during testing

- Route loaders returned the wrong shape, so no page rendered at first.
- The barcode scanner did not verify check digits because ZXing format names use underscores.
- The bulk barcode tool ignored the default format when no format column was chosen.
- Progress updates in the bulk tools could fail after navigating away.
- The page container showed a focus ring around the whole page.
- Icons had no default size, which made some controls oversized.
- A dock button and the settings link had no icons.
- The barcode message did not show the encoded value.
- Quiz: removed a leftover timer that would have marked every question wrong 0.9 seconds after it appeared.

### Changed

- The default QR content type shows a sample address on first load.
- The quiz timer and answers run entirely in the browser; results are stored only on the device.
