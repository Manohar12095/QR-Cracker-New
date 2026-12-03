# Privacy statement (technical)

This describes how the software behaves. It is not a legal privacy notice. Have one reviewed before publishing.

## Summary

- No accounts, sign-in, sign-up or admin area.
- No database and no server-side storage of anything the visitor does.
- No analytics, advertising identifiers or third-party trackers.
- Text, images, keys, passwords and scanned content are processed in the browser.
- The app loads only its own files: the HTML, CSS, JavaScript, fonts and libraries are served from the same origin.
  Addresses that appear in the source (for example the base address of a social profile) are text that gets encoded into
  codes. They are never requested by the app.

## What is stored, and where

Everything the app remembers is kept in the browser's `localStorage`, under one key, `qrlab:v4`:

| Data | Why | Default |
| --- | --- | --- |
| Theme, motion and particle settings | Appearance | Set on first use |
| History of codes made and read (kind, label, a short preview) | Lets you look back at recent work | On. Switch off in Settings |
| Lesson progress, bookmarks, last lesson | Learning centre | Empty |
| Quiz XP, results counts, streak, achievements | Quiz | Empty |
| Saved barcode products (name, value, price, serial, stock) | Barcode studio | Empty |

Wi-Fi passwords are masked in the scan history. Other scanned content is stored as a preview of up to 60 characters
while History is on, so a link containing a token can appear in the history. Switch History off, or clear it, if this matters.

RSA key pairs made in the Cipher Lab are kept only in memory on that page and disappear when the page is left.
Passwords typed into password fields are not stored.

## What is never sent

No scanned content, text, image, key, password or product is sent to a server, because the app has none.
The only network activity is loading the app's own files. A link you choose to open is opened by your browser,
as any link would be.

## Your controls

- Settings → Your data → **Download my data**: a JSON file of everything in local storage.
- Settings → Your data → **Erase everything**: removes all of the above. This cannot be undone.
- Settings → History → **Clear history**, or switch History off.
- Clearing the site's data in the browser settings also removes everything.

## Hosting

The host that serves the files sees ordinary request logs (IP addresses, time, file names), as with any website.
Choose a host and configure its logging according to your own policy.

## Children and minors

The app has no age gate, collects no data about users, and contains no advertising. Lesson content on cryptography is
suitable for general audiences. Review the content if children are a likely audience.

## Review before publishing

The owner should have a lawyer confirm the wording for the jurisdiction in which the site is published, and decide what
notice, if any, is required.
