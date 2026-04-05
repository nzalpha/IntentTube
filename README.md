# YouTube Blocker – Chrome Extension (Manifest V3)

A minimal Chrome extension that blocks or unblocks YouTube (`youtube.com` and `m.youtube.com`), redirects blocked requests to a local page, and can allow only specific videos via direct links.

## Features

- **Block / unblock** YouTube and `m.youtube.com`
- **Allow-list specific videos** by pasting a direct YouTube link or video ID in the popup
- **Redirect** blocked main-frame requests to local `blocked.html`
- **Toggle** via extension popup with immediate UI update
- **Persisted state** using `chrome.storage.local`
- **Declarative rules** via `declarativeNetRequest` (no host injection)

## How “Allow only specific videos” works

When blocking is enabled:

- Requests to YouTube are blocked by default and redirected to `blocked.html`
- Allowed video IDs are matched with higher-priority allow rules for direct video URLs
- Only direct links to those video pages are opened (for example `watch?v=...`, `shorts/...`, `embed/...`)

You can add videos from the popup using:

- Full URL (for example `https://www.youtube.com/watch?v=dQw4w9WgXcQ`)
- Mobile URL (`https://m.youtube.com/watch?v=...`)
- Shorts / embed URLs
- Raw 11-character YouTube video ID

## Permissions

| Permission | Purpose |
|------------|--------|
| `storage` | Persist block state and allowed video IDs across sessions/restarts |
| `declarativeNetRequest` | Add/remove redirect and allow rules without injecting scripts |
| `*://*.youtube.com/*`, `*://www.youtube.com/*`, `*://m.youtube.com/*` (host) | Required so the extension can declare rules for YouTube origins |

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

1. Open `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked** and select the folder containing `manifest.json`
4. (Optional) Pin **YouTube Blocker** in the toolbar

## Usage

- **Enable blocking**: open popup → click **Block YouTube**
- **Allow a specific video**: paste video URL/ID in popup → click **Add**
- **Remove allowed video**: click **Remove** next to the video in popup
- **Disable blocking**: open popup → click **Unblock YouTube**

## Security and behavior

- Manifest V3 service worker only (`background.js`)
- Declarative rules only (`declarativeNetRequest`)
- No content scripts, no script injection, no remote code
- Rules apply only to declared YouTube hosts
