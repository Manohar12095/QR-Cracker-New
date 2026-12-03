<p align="center"><img src="assets/icons/logo.png" alt="IN NET CREATIONS" width="220"></p>

# IN NET QR Cracker Lab 4.0

<p align="center"><strong>Powered by IN NET CREATIONS</strong> · Created by <strong>Manohar_S</strong></p>

A public, client-side lab for QR codes, barcodes, classical and modern ciphers, a learning centre and a quiz.
It is a set of static files. There is no sign-in, no admin area, no database, no e-mail, and no tracking.
Everything runs in the visitor's browser, and the app works offline once it has loaded.

## Quick start

```bash
npm install          # optional: only needed to regenerate or test with the dev tools
npm test             # 58 engine tests (Node)
npm run serve        # then open http://localhost:8080
```

Opening `index.html` by double-click will not work for every feature: browsers require a web server
(and HTTPS, or `localhost`) for the camera, the service worker and some module loading.

## Deploy to Vercel

This folder is the deployable site: `index.html` sits at the repository root, so Vercel needs no build step.

1. Push this repository to GitHub (the repository root must contain `index.html`).
2. In Vercel choose **Add New → Project → Import Git Repository**.
3. Framework Preset: **Other**. Build Command: leave empty. Output Directory: leave empty (the root).
4. Deploy. `vercel.json` adds the cache and security headers, including `no-cache` for the service worker.
5. Open the HTTPS URL. Camera scanning, the service worker and browser cryptography need HTTPS.

Every push to `main` redeploys automatically. There are no environment variables, no database and no server.
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for other hosts.

## What is inside

| Area | What it does |
| --- | --- |
| QR Studio | 21 kinds of content, 6 style presets, colours, gradients, shapes, logo, frames and labels, a test scan of the finished image, 3D preview, PNG/JPG/SVG/PDF export |
| QR Scanner | Camera or image (or paste). Every link gets a heuristic security verdict; nothing is opened automatically |
| Bulk QR | CSV to a ZIP of QR images, with a report that explains every skipped row |
| Barcode Studio | 14 formats with check digits, live validation, labels, a 3D view of the bars, saved products |
| Barcode Scanner | 1D and 2D barcodes from the camera or an image, with check-digit verification |
| Bulk barcodes | CSV to barcode images, an optional label PDF, and a report |
| Cipher Lab | 13 encodings, 13 classical ciphers (with a 3D rotor), modern cryptography (hashes, HMAC, PBKDF2, Argon2id, AES-GCM, ChaCha20-Poly1305, RSA, signatures), a pattern detector, and a script-compatibility matrix |
| Learning Centre | 19 lessons, live demos, exercises, bookmarks, progress |
| Quiz | Practice and timed rounds, a daily challenge, XP and levels, streaks, 11 achievements |
| Tools | Password generator, file hashes (SHA-2 and SHA-3), base converter, text statistics |
| Settings | Three themes, motion and particle controls, optional on-device history, download or erase your data |

Full inventory: [docs/FEATURES.md](docs/FEATURES.md).

## Screenshots

![Home page with the 3D QR field](docs/screenshots/01-home-desktop.png)

| QR Studio | Cipher Lab | Lesson with demo | Home on a phone |
| --- | --- | --- | --- |
| ![QR Studio](docs/screenshots/02-qr-studio.png) | ![Cipher Lab](docs/screenshots/03-cipher-lab.png) | ![Lesson](docs/screenshots/04-lesson-with-demo.png) | ![Phone](docs/screenshots/05-home-phone.png) |

## Privacy in one paragraph

Scanned images, typed text, keys and passwords are processed on the device and are not sent anywhere.
Settings, history, progress and quiz results are kept in this browser's local storage and can be downloaded or erased
in Settings. The app loads only its own files (fonts and libraries are self-hosted). Full statement:
[docs/PRIVACY.md](docs/PRIVACY.md).

## Documentation

- [User guide](docs/USER_GUIDE.md): how to use each room
- [Developer guide](docs/DEVELOPER_GUIDE.md): how the code is organised and how to extend it
- [Architecture](docs/ARCHITECTURE.md): layers, data flow, storage, offline behaviour
- [Testing](docs/TESTING.md): suites, how to run them, and the results of the last run
- [Deployment](docs/DEPLOYMENT.md): static hosting, HTTPS, the offline cache
- [Privacy](docs/PRIVACY.md): what is stored, where, and what is never sent
- [Libraries and licences](docs/LIBRARIES.md)
- [Known limitations](docs/KNOWN_LIMITATIONS.md): read this before publishing
- [Changelog](docs/CHANGELOG.md): what was removed and what was added in 4.0

## Licence

`package.json` says `UNLICENSED`. The owner must choose and add a licence before publishing the source.
Third-party libraries keep their own licences (see docs/LIBRARIES.md).

## Credits

Powered by **IN NET CREATIONS**. Created by **Manohar_S** (the original QR Cracker repository, `Manohar12095/QR-Cracker`).
