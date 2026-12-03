# Known limitations

Read this before publishing. Each item is a real limit of this build.

## Product

- **Static QR codes only.** A printed code cannot be changed afterwards, because that needs server storage.
- **No shared data.** Progress, quiz results, history and products belong to one browser. There is no sync between devices,
  and clearing the site's data removes them. Use Settings → Download my data to keep a copy.
- **One QR code per image in the image scanner.** The camera reads one code at a time. The barcode scanner reads one barcode per image.
- **The link inspector is a set of heuristics.** It can miss a malicious site and can flag a harmless one. "Low apparent risk" is
  never a promise of safety. The app never opens or fetches links to check them.
- **Test scans are a check of this device's decoder.** Phones and scanners differ. Test printed codes with your own devices.
- **Some damaged, distant or low-contrast barcodes will not read.** This depends on the camera and the light.
- **Dates and times in the event code** use the local time you enter; no time-zone conversion is performed.

## Platforms and testing

- **Only headless Chromium was tested.** Safari (iOS and macOS), Firefox and Samsung Internet were not run.
- **No real camera was used.** The camera code paths are structured to work, but the tests exercise the image paths only.
  Camera access requires HTTPS (or localhost) and the user's permission.
- **Screen readers were not tested.** The automated accessibility scan does not replace testing with NVDA, VoiceOver or TalkBack.
- **3D needs WebGL.** Without it, the 3D views show a message and the 2D tools still work.
- **Browser cryptography needs HTTPS or localhost.** Opened over plain HTTP on another address (for example a phone testing
  a laptop's server on the local network), the hashing, encryption, key and file-hash tools show a message instead of working.
- **Load time on slow networks has not been measured.** The largest file is the barcode library (about 1.1 MB, loaded only in barcode views).

## Content

- **Lessons and quiz questions were written by an AI assistant** and need review by a subject-matter expert before they are presented as authoritative.
- **The pattern detector and the Caesar and Vigenère analysis are hints.** Short or random texts can look like anything.
- **Password entropy is an estimate** from the character pool and length. It does not check against breached-password lists.

## Legal and operations

- **The privacy statement is technical, not legal.** Have a lawyer review it for the jurisdiction where you publish (docs/PRIVACY.md).
- **No licence is chosen yet.** `package.json` says UNLICENSED.
- **Hosting providers keep ordinary request logs** (IP address, time, file names). Configure them to your policy.
- **Some vendored libraries do not print their version in the file** (qr-code-styling, jsQR, qrcode-generator, ZXing). Record
  exact versions when you re-vendor (docs/LIBRARIES.md).
- **The noble cryptography bundle cannot be rebuilt from this repository alone.** Its build step is not included.
- **Clearing data cannot be undone.** Download a copy first.

## Maintenance

- **Offline cache must be regenerated** after changes: run `npm run sw` before deploying (docs/DEPLOYMENT.md).
- **The data files are plain JSON** and are not validated against a schema beyond the tests in tests/engines.
