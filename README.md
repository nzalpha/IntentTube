# YouTube Blocker – Chrome Extension (Manifest V3)

A minimal Chrome extension that blocks or unblocks YouTube (youtube.com and m.youtube.com) and redirects blocked requests to a local page. State is persisted and toggled via the popup.

## Features

- **Block / unblock** YouTube and m.youtube.com
- **Redirect** blocked main-frame requests to a local `blocked.html` page
- **Toggle** via extension popup with immediate UI update
- **Persisted state** using `chrome.storage.local`
- **Declarative rules** via `declarativeNetRequest` (no host injection)

## Permissions

| Permission | Purpose |
|------------|--------|
| `storage` | Persist block/unblock state across sessions and restarts |
| `declarativeNetRequest` | Add/remove redirect rules for YouTube without injecting scripts |
| `*://*.youtube.com/*`, `*://www.youtube.com/*`, `*://m.youtube.com/*` (host) | Required so the extension can declare redirect rules for these origins |

No broad “read/write all data” permissions; no content scripts or code injection on pages.

## Folder structure

```
youtubeblock/
├── manifest.json
├── background.js
├── popup.html
├── popup.js
├── blocked.html
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## How to load the extension in Chrome

1. **Open the extensions page**
   - Go to `chrome://extensions/`
   - Or: Menu (⋮) → **Extensions** → **Manage Extensions**

2. **Enable Developer mode**
   - Turn on **Developer mode** (toggle in the top-right).

3. **Load the extension**
   - Click **Load unpacked**.
   - Select the `youtubeblock` folder (the one that contains `manifest.json`).
   - The extension should appear in the list with name **YouTube Blocker**.

4. **Pin the icon (optional)**
   - Click the puzzle icon in the toolbar → find **YouTube Blocker** → pin it for quick access.

5. **Test**
   - With blocking **on**: open `https://www.youtube.com` or `https://m.youtube.com`; you should be redirected to the “YouTube is blocked” page.
   - With blocking **off**: YouTube should load normally.
   - Use the popup to switch between **Block YouTube** and **Unblock YouTube** and confirm the status and behavior update immediately.

## Usage

- **Block**: Click the extension icon → click **Block YouTube**. Status shows “Blocked”.
- **Unblock**: Click the extension icon → click **Unblock YouTube**. Status shows “Unblocked”.
- Blocked visits to YouTube (or m.youtube.com) are redirected to the built-in blocked page; unblock via the popup as above.

## Security and behavior

- **Manifest V3** only; uses a **service worker** (`background.js`), no persistent background page.
- **Declarative net request** only; no `webRequest` or blocking of arbitrary URLs beyond the declared YouTube hosts.
- **Minimal permissions**: storage + declarativeNetRequest + the listed YouTube host permissions.
- No remote scripts or external dependencies; all logic is in the provided files.

## Replacing icons

The repo includes small placeholder PNGs. To use your own:

- Replace `icons/icon16.png`, `icons/icon48.png`, and `icons/icon128.png` with PNGs of the corresponding sizes (16×16, 48×48, 128×128).
- Reload the extension at `chrome://extensions/` (click the refresh icon on the extension card).
