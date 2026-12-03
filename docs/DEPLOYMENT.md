# Deployment

The app is static: HTML, CSS, JavaScript modules, JSON, fonts, images and vendored libraries.
There is no build step and no server code, and no environment variables are needed.

## Requirements

- **HTTPS** (or `localhost` while developing). Cameras, the service worker, the offline cache and browser cryptography
  (SHA-256, HMAC, key derivation, encryption, RSA, file hashes) require a secure context. Over plain HTTP on another
  address, those features show a message; everything else still works.
- A host that serves files from the project root. All URLs are relative, so a subfolder also works.

## Hosting options

- **Vercel:** import the repository with the framework preset **Other**, no build command and the root as output.
  The included `vercel.json` sets the cache and security headers. See the Vercel section below.
- **Netlify, Cloudflare Pages:** create a project with no framework and no build command; the output directory is the
  project root. Deploy.
- **GitHub Pages:** publish the root of the branch. The app uses hash routes (`#/qr`), so no rewrite rules are needed.
- **Any static host:** upload the files. Keep the folder structure exactly as it is.

## Vercel

The repository root is the site root (`index.html` is at the top level), so Vercel deploys it without a build.

1. Push the repository to GitHub.
2. In Vercel: **Add New → Project → Import Git Repository**, and pick the repository.
3. Framework Preset: **Other**. Build Command: leave empty. Output Directory: leave empty. Root Directory: `./`.
4. Deploy. Vercel gives an HTTPS URL, and every push to `main` redeploys.
5. Optional: add a custom domain under **Settings → Domains**.

`vercel.json` in the repository root sets:

- `Cache-Control: no-cache` for `sw.js`, `sw-assets.js` and `index.html`, so a new service worker is picked up.
- A short cache for `src/` and `styles/`, and a one-week cache for `assets/` and `vendor/`.
- `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and a `Permissions-Policy` that allows only the camera
  (used by the scanners).
- The correct `Content-Type` for `manifest.webmanifest`.

`.vercelignore` keeps `tests/`, `docs/`, `scripts/` and `node_modules/` off the deployed site. They are development
files only; the app itself needs `index.html`, `manifest.webmanifest`, `sw.js`, `sw-assets.js`, `src/`, `styles/`,
`vendor/` and `assets/`.

No environment variables, server functions or database are used.

## Recommended headers

- `Content-Type: application/manifest+json` for `manifest.webmanifest` (most hosts already do this).
- `Cache-Control: no-cache` for `sw.js`, so browsers check for a new service worker on every visit.
- Long caching (for example one day or more) is fine for the rest, because the service worker controls updates.

## Keeping the offline cache correct

`sw-assets.js` lists every file the app needs and carries a version derived from their contents. After **any** change to
files under `src/`, `styles/`, `vendor/`, `assets/`, `index.html` or `manifest.webmanifest`, run:

```bash
npm run sw
```

Then deploy. Visitors receive the new version on their next visit, and the old cache is removed.
Skipping this step means visitors can keep seeing old files until the cache is replaced.

## Before going live

1. `npm test` and `npm run e2e` pass on the machine you deploy from.
2. The privacy wording and the licence are settled (see docs/PRIVACY.md and the README).
3. The known limitations are acceptable (docs/KNOWN_LIMITATIONS.md).
4. Scan a printed QR code and a printed barcode with your own phone.
5. Open the site over HTTPS on a phone and check the camera permission prompt and the offline reload.
