# User guide

Open the lab, then choose a room from the dock at the top (on phones, the bar at the bottom).
Press **Ctrl+K** (or **/**) to search anything, including lessons and tools.

## QR Studio

1. **Content.** Choose a type (website, text, Wi-Fi, contact card, UPI payment, and 16 more). Fill the fields.
   The code appears at once. Invalid input shows a clear message instead of an unreadable code.
2. **Style.** Start from a preset chip, or set the dot colour, background, gradient, dot and corner shapes, and the quiet zone.
   Add a logo in the centre (use error correction Q or H with a logo). Add a frame or a label such as "SCAN ME".
3. **Preview.** The code is test-scanned on this device with a decoder. A pass means the finished image decodes back
   to exactly what you typed. The readability list explains contrast and logo issues. Press **3D** for a glass card you can tilt.
4. **Export.** PNG, JPG, SVG (vector, sharp at any size), or a print-ready PDF at the width you choose.
   Frames and labels appear on PNG, JPG and PDF. SVG exports the code itself.

Always scan a printed code with your own phone before relying on it.

## QR Scanner

- **Camera:** press *Start camera*, choose the back or front camera, and hold the code steady in good light.
  The camera runs only while this page is open.
- **Image:** drop or choose a photo or screenshot, or paste an image with Ctrl+V. One code per image.
- **Result:** the content, what kind of content it is, and a verdict:
  - *High risk*: strong signs of imitation, a raw IP address, a script, or a look-alike domain.
  - *Caution*: warning signs such as a shortener, plain http, many hyphens, or a redirect inside the link.
  - *Low apparent risk*: no common warning signs. This is **not** a guarantee that a site is safe.
- Links are never opened automatically. *Open link* asks for confirmation first. Save the report as a text file if you need one.

## Bulk QR

Upload a CSV file (the first row is the headings). Choose the content column, the kind of content, an optional name
column and a style. The table shows which rows are valid. **Generate ZIP** creates one PNG per valid row plus `report.csv`,
which lists every row and why any row was skipped. Up to 500 rows.

## Barcode Studio

Choose a format and type the value. The app checks the value for that format and adds the check digit when it is missing
(for example, 12 digits become 13 for EAN-13). The message shows the value that will be encoded.
Adjust the bar height, module width, colours, and whether the number is printed under the bars.
Add a product name, price and serial, then choose a label size to get a label preview, PNG at 300 dpi, or a label PDF.
**3D bars** turns the same barcode into extruded bars you can rotate. **Save as product** keeps the barcode in *Saved products*,
where you can record stock. Saved products stay on this device.

## Barcode Scanner

Camera or image, as for QR. The result shows the format, the value, and whether the check digit is valid.
If the value matches a saved product, the product name and stock appear.

## Bulk barcodes

Upload a CSV. Choose the value column, an optional format column, a default format for rows without one, and optional name
and price columns. Rows that are not valid for their format are skipped and listed in `report.csv`. Tick the option to also
produce a 50 × 30 mm label sheet PDF, one label per page.

## Cipher Lab

- **Encodings** (Base64, Base32, Base16, Base58, binary, decimal, octal, ASCII, Unicode, UTF-8, URL, HTML, Morse).
  Encode or decode. The *Every encoding at once* table shows all of them for the same input.
  Encodings are reversible: anyone can decode them. They hide nothing.
- **Classical ciphers** (Caesar, ROT13, ROT47, Atbash, Affine, substitution, Vigenère, Beaufort, Playfair, Hill,
  rail fence, columnar transposition, Scytale). Each shows its rules, a worked example, its weakness, and the steps for your
  input. Caesar and ROT13 also turn a 3D rotor. *Random key* sets a key for you.
- **Modern cryptography.** Hashes (SHA-256/384/512 and SHA3-256/512), HMAC, PBKDF2 and Argon2id key derivation,
  password-based encryption (AES-256-GCM or ChaCha20-Poly1305, with authentication), RSA-OAEP encryption,
  and RSA-PSS signatures with a tamper test. All of it runs in your browser; keys stay on the device.
- **Pattern detector.** Paste unknown text. It ranks likely encodings and ciphers, and shows the decoded result where
  it can. These are hints, not proof.
- **Script matrix.** Shows which methods survive each script (Latin, Tamil, Arabic, emoji and so on). Computed live.

## Learning Centre

Nineteen lessons in three levels, from "What is a cipher?" to RSA and digital signatures. Each lesson has a live demo
where relevant, exercises with answers hidden until you open them, and links into the Cipher Lab.
*Mark complete* adds 20 XP. Bookmarks and progress are saved on this device.

## Quiz

- **Practice** or **Timed** (20 seconds per question). Choose a category, difficulty and question count.
- **Today's challenge** is the same five questions for everyone each day. Finish it once for the daily bonus.
- Answers score XP, faster correct answers score more in timed mode, and a perfect round gets a 25% bonus.
  Levels grow as XP grows. Streaks count consecutive days with a finished quiz.
- Keyboard: press **1–4** to answer, **Enter** for the next question.
- Achievements unlock from your results on this device.

## Tools

- **Password generator.** Random characters from the browser's cryptographic generator. Choose the length and character kinds.
  The entropy estimate is only as good as the pool size; a password manager is still the better choice.
- **File hashes.** Drop a file (up to 300 MB). The file is read on this device. Paste an expected hash to check it.
- **Base converter.** Convert a number between bases 2 to 36, shown in bases 2, 8, 10 and 16.
- **Text statistics.** Characters, words, lines, UTF-8 bytes and reading time.

## Settings

Theme (Paper by default, plus Prism and Aurora), motion (On by default; Auto follows your system's reduce-motion setting), background particles (High by default),
History on or off, **Download my data**, and **Erase everything**.

## Accessibility

Every control has a label and visible focus, and motion can be reduced. The 3D views have text alternatives, and the 2D views
work without WebGL. An automated accessibility scan of every page found no violations in any of the three themes.
