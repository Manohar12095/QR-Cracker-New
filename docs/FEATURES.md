# Features

## At a glance

| Item | Count |
| --- | --- |
| QR content types | 21 (in 4 groups: Web, Basic, Social, Payments) |
| QR style presets | 6 |
| Barcode formats | 14 (1D: 11, 2D: 3) |
| Encodings | 13 |
| Classical ciphers | 13 (5 families) |
| Lessons | 19 (6 beginner, 6 intermediate, 7 advanced), 38 exercises, about 139 minutes of reading |
| Quiz questions | 48 static, plus 3 generated puzzle types |
| Quiz categories | 8 |
| Achievements | 11 |
| Themes | 3 (Prism, Aurora, Paper) |
| Browser routes | 16 patterns |

## QR Studio

- Content: Website, Plain text, Wi-Fi, Contact card, Email, Phone call, SMS, Calendar event, WhatsApp, Instagram,
  Facebook, YouTube, LinkedIn, Other network, UPI payment, Map location, PDF link, Image link, Video link, App download,
  Multi-link page.
- Style: six presets; foreground and background colours; transparent background; gradient (linear or radial) with two colours;
  dot shapes (square, dots, rounded, extra rounded, classy, classy rounded); corner frame shapes (square, rounded, circle);
  corner centre shapes; quiet zone from 0 to 10 modules; error correction L, M, Q, H.
- Logo in the centre (PNG, JPG, WebP, GIF or SVG up to 2 MB), sized 10% to 30%.
- Frames: none, simple border, rounded border, label below, label above; any label text in any script.
- Checks: readability advice (contrast, light-on-dark, transparency, logo size and error correction, quiet zone, density)
  and a real test scan of the finished image with jsQR, comparing the decoded text with what was entered.
- Preview: 2D, or a 3D glass card that tilts with the pointer.
- Export: PNG (512, 1024 or 2048 px), JPG, SVG, and a print-ready PDF (25, 40, 50, 75 or 100 mm), copy of the content.

## QR Scanner

- Camera (back or front) with a live frame loop; image upload; paste from the clipboard.
- Results: the content (Wi-Fi passwords masked), the kind of content, a verdict, the findings, and actions.
- Link inspector (offline heuristics): raw IP addresses, look-alike and typo-squatted brand domains, brand names on
  unrelated domains, punycode, risky top-level domains, shorteners, plain http, many sub-domains or hyphens, credential-themed
  paths, redirect parameters, very long links and heavy percent-encoding. Scripts and data URLs are flagged high risk.
- Payment requests (UPI) show the payee and amount; Wi-Fi, contact, calendar and app links get their own kind labels.
- Save a text report; open a link only after confirmation.
- Recent scans on this device (only while History is on).

## Bulk QR

- CSV upload (comma, semicolon or tab; quotes and BOM handled); up to 500 rows; a column map; a style preset.
- Kinds: web address, plain text, phone number, e-mail address.
- ZIP with one PNG per valid row and `report.csv` listing every row with its status and reason.
- Duplicates are skipped and reported.

## Barcode Studio

- Formats: Code 128, Code 39, EAN-13, EAN-8, UPC-A, UPC-E, ITF-14, ITF (interleaved 2 of 5), Codabar, ISBN, ISSN,
  Data Matrix, PDF417, Aztec.
- Validation and check digits: GS1 check digits for EAN, UPC and ITF-14 (added when missing); ISBN-10 converted to ISBN-13;
  ISSN check; UPC-E check digit verified through its UPC-A expansion; length and character rules for each format. Every validation message explains the rule.
- Look: bar height, module width, bar and background colours, the number under the bars.
- Labels: sizes 40 × 25, 50 × 30, 60 × 40, 100 × 50 and 100 × 150 mm; product name, price, serial; PNG at 300 dpi; PDF.
- 3D bars: the bars of the same barcode extruded and rotated.
- Exports: PNG (2× size), SVG, PDF.
- Saved products: name, value, format, price, serial, stock (editable), delete. Kept only on this device.

## Barcode Scanner

- ZXing decoder over camera or image or paste, with a hint list of the supported formats.
- Verdict: format, value, check-digit result for the formats that have one, and a match against saved products.

## Bulk barcodes

- CSV with value, optional format, default format, optional name and price columns.
- Each row is validated for its own format; invalid rows are skipped and reported.
- ZIP with one PNG per valid row, optional label sheet PDF (50 × 30 mm, one label per page), and `report.csv`.

## Cipher Lab

- Encodings: Base64, Base32, Base16 (hex), Base58, binary, decimal, octal, ASCII, Unicode, UTF-8 bytes, URL encoding,
  HTML entities, Morse code. Encode or decode, with a table showing all of them for the same input.
- Classical ciphers: Caesar, ROT13, ROT47, Atbash, Affine, substitution, Vigenère, Beaufort, Playfair, Hill, rail fence,
  columnar transposition, Scytale. Each has rules, a worked example, a weakness, step notes, warnings, and random keys.
  Caesar and ROT13 show a 3D rotor.
- Modern cryptography (in the browser): SHA-256, SHA-384, SHA-512, SHA3-256, SHA3-512; HMAC-SHA-2; PBKDF2-HMAC-SHA-256;
  Argon2id; password encryption with AES-256-GCM or ChaCha20-Poly1305 (600,000 PBKDF2 rounds, authenticated, tamper-detected);
  RSA-OAEP 2048-bit encryption and decryption; RSA-PSS 2048-bit signing and verification with a tamper demonstration.
- Pattern detector: ranks Base64, Base32, hexadecimal, binary, decimal and octal bytes, ASCII codes, Morse, URL encoding, HTML
  entities, Unicode code points, hash lengths, Caesar and ROT13 (by English frequency and common words), Atbash,
  polyalphabetic and monoalphabetic signals, and plain English. Shows statistics and repeated trigrams.
- Script matrix: round-trip results for 14 scripts (English, Tamil, Hindi, Arabic, Japanese, Chinese, Korean, Russian, Greek,
  Hebrew, Thai, Spanish, German, emoji) across all encodings or all classical ciphers.

## Learning Centre

- 19 lessons (list in the table of contents of the app and in src/data/lessons.json), filtered by level and by search.
- Live demos: encodings (Base64, binary), Caesar with a shift slider, ROT13, Vigenère with a key, substitution with a key,
  rail fence with a rail slider, frequency analysis with a letter chart and index of coincidence, SHA-256 with avalanche.
  Other lessons link to the Cipher Lab tab that demonstrates them.
- Exercises with answers hidden until opened; bookmarks; progress; continue where you left off; +20 XP per completed lesson.

## Quiz

- Modes: practice, or timed (20 seconds per question, with a timer bar and a timeout that scores zero).
- Filters: category (8), difficulty (beginner to expert), question count (5, 10, 15, 20).
- Generated puzzles: encoding identification, decode the message, and select the correct Caesar key. Each generated question is
  checked by the engine against its own answer in the tests.
- Daily challenge: the same five questions for everyone on a given date, with a daily bonus, once per day.
- Scoring: 10 XP × difficulty (1, 1.5, 2, 3); timed speed bonus up to 5 XP; perfect-round bonus of 25%; daily bonus of 20 XP.
- Levels: level n starts at 60 × (n − 1)² XP. Streaks count consecutive days with a finished quiz, with a best value kept.
- Achievements (11): First Steps, Flawless, On a Roll, Unstoppable, Daily Hero, Speed Demon, Explorer, Cipher Adept, Student,
  Foundations, Cryptographer.
- Answers with keys 1 to 4; Enter for the next question; review of every answer with its explanation.

## Tools

- Password generator: 8 to 64 characters; lower, upper, digits, symbols; optional removal of look-alike characters;
  entropy estimate and strength label; the browser's cryptographic random source.
- File hashes: SHA-256, SHA-512 and SHA3-256 of a file up to 300 MB, read on this device; optional comparison with an expected hash.
- Base converter: any base from 2 to 36 to bases 2, 8, 10 and 16, with BigInt precision.
- Text statistics: characters, words, lines, UTF-8 bytes, reading time.

## Settings and data

- Theme: Paper (default), Prism, Aurora. Motion: On (default), Auto (follows the system), Off. Background particles: High (default), Off, Low, Medium.
- History on or off; clear history.
- Download all local data as JSON; erase everything.

## Home

- An editorial landing page in the reference composition: a four-line "Crack the code. Keep your privacy." display
  headline set in Archivo Black, with a teal-to-blue and a blue-to-magenta gradient line.
- The 3D QR field sits in a clean specimen stage on the right, followed by the three primary actions, the icon
  feature chips and a privacy note; a caption inside the stage explains the click/drag controls.
- Below the fold: the feature marquee, six room cards, this device's stats and the privacy reasons.

## Shell and accessibility

- Floating dock pinned to the bottom on every screen: QR, Barcode, Cipher, Learn, Quiz, Tools, plus search, theme and settings.
- Command palette: Ctrl+K or / opens search over every room, every lesson and settings.
- Keyboard: Tab through all controls; Enter and Space on dropzones; 1 to 4 in the quiz.
- Reduced motion, screen-reader labels, text alternatives for 3D views, no information conveyed by colour alone (icons and words accompany it).
- Installable as an app (manifest with shortcuts); works offline after the first visit.

## Deliberately not included

- Accounts, sign-in, admin area, owner gate, database, cloud sync, e-mail, analytics, advertising, leaderboard.
- Dynamic QR codes (the content can be changed after printing): these need server storage, so only static codes are made.
  The earlier Flask line in the QR-Cracker repository history had them.
