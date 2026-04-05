/**
 * YouTube Blocker - Service Worker (Manifest V3)
 * Manages dynamic blocking rules, allowed videos, and persisted state.
 */

const RULE_IDS = [1, 2];
const ALLOW_RULE_ID_START = 1000;
const STORAGE_KEY = 'youtubeBlockEnabled';
const ALLOWED_VIDEOS_KEY = 'allowedVideoIds';

/**
 * Build redirect rules for YouTube domains.
 * Redirects main_frame requests to the extension's blocked page.
 */
function getBlockRules() {
  return [
    {
      id: RULE_IDS[0],
      priority: 1,
      action: {
        type: 'redirect',
        redirect: { extensionPath: '/blocked.html' }
      },
      condition: {
        urlFilter: '||youtube.com',
        resourceTypes: ['main_frame']
      }
    },
    {
      id: RULE_IDS[1],
      priority: 1,
      action: {
        type: 'redirect',
        redirect: { extensionPath: '/blocked.html' }
      },
      condition: {
        urlFilter: '||m.youtube.com',
        resourceTypes: ['main_frame']
      }
    }
  ];
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build allow rules for specific YouTube video IDs.
 * A higher-priority allow rule is evaluated before domain-level redirect block rules.
 */
function getAllowRules(videoIds) {
  return videoIds.map((videoId, index) => {
    const escapedId = escapeRegex(videoId);
    return {
      id: ALLOW_RULE_ID_START + index,
      priority: 2,
      action: {
        type: 'allow'
      },
      condition: {
        regexFilter:
          `^https?://(?:www\\.|m\\.)?youtube\\.com/(?:watch\\?(?=.*(?:^|[?&])v=${escapedId}(?:[&#]|$)).*|shorts/${escapedId}(?:[/?#]|$)|embed/${escapedId}(?:[/?#]|$))`,
        resourceTypes: ['main_frame']
      }
    };
  });
}

function normalizeAllowedVideos(rawVideoIds) {
  if (!Array.isArray(rawVideoIds)) {
    return [];
  }

  const unique = new Set();
  for (const value of rawVideoIds) {
    if (typeof value !== 'string') {
      continue;
    }

    const trimmed = value.trim();
    if (!/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
      continue;
    }

    unique.add(trimmed);
  }

  return Array.from(unique);
}

/**
 * Apply or remove rules based on enabled state and allow-list.
 * @param {boolean} enabled - Whether YouTube should be blocked
 * @param {string[]} [rawAllowedVideoIds] - Optional list of explicitly allowed video IDs
 */
async function setBlockState(enabled, rawAllowedVideoIds) {
  const isEnabled = enabled === true;
  const allowedVideoIds = rawAllowedVideoIds
    ? normalizeAllowedVideos(rawAllowedVideoIds)
    : normalizeAllowedVideos((await chrome.storage.local.get(ALLOWED_VIDEOS_KEY))[ALLOWED_VIDEOS_KEY]);

  const dynamicRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingAllowRuleIds = dynamicRules
    .filter((rule) => rule.id >= ALLOW_RULE_ID_START)
    .map((rule) => rule.id);

  const removeRuleIds = [...new Set([...RULE_IDS, ...existingAllowRuleIds])];

  if (isEnabled) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      addRules: [...getBlockRules(), ...getAllowRules(allowedVideoIds)],
      removeRuleIds
    });
  } else {
    await chrome.declarativeNetRequest.updateDynamicRules({
      addRules: [],
      removeRuleIds
    });
  }

  await chrome.storage.local.set({
    [STORAGE_KEY]: isEnabled,
    [ALLOWED_VIDEOS_KEY]: allowedVideoIds
  });
}

/**
 * Parse a YouTube URL or raw video ID into a canonical video ID.
 * @param {string} value
 * @returns {string|null}
 */
function parseVideoId(value) {
  const input = String(value ?? '').trim();
  if (!input) {
    return null;
  }

  if (/^[A-Za-z0-9_-]{11}$/.test(input)) {
    return input;
  }

  let url;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');

  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (url.pathname === '/watch') {
      const videoId = url.searchParams.get('v');
      return /^[A-Za-z0-9_-]{11}$/.test(videoId ?? '') ? videoId : null;
    }

    const pathMatch = url.pathname.match(/^\/(shorts|embed)\/([A-Za-z0-9_-]{11})(?:\/|$)/);
    if (pathMatch) {
      return pathMatch[2];
    }
  }

  if (host === 'youtu.be') {
    const shortId = url.pathname.split('/').filter(Boolean)[0] ?? '';
    return /^[A-Za-z0-9_-]{11}$/.test(shortId) ? shortId : null;
  }

  return null;
}

async function getStoredState() {
  const data = await chrome.storage.local.get([STORAGE_KEY, ALLOWED_VIDEOS_KEY]);
  return {
    enabled: data[STORAGE_KEY] === true,
    allowedVideoIds: normalizeAllowedVideos(data[ALLOWED_VIDEOS_KEY])
  };
}

/**
 * Initialize: load saved state and apply rules when service worker starts.
 */
chrome.runtime.onInstalled.addListener(async () => {
  const { enabled, allowedVideoIds } = await getStoredState();
  await setBlockState(enabled, allowedVideoIds);
});

/**
 * Ensure rules match stored state when service worker wakes (e.g. after restart).
 */
chrome.runtime.onStartup.addListener(async () => {
  const { enabled, allowedVideoIds } = await getStoredState();
  await setBlockState(enabled, allowedVideoIds);
});

/**
 * Handle messages from popup to toggle block state and manage allowed videos.
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'TOGGLE_BLOCK') {
    setBlockState(message.enabled)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: String(err) }));
    return true;
  }

  if (message?.type === 'GET_STATE') {
    getStoredState()
      .then((state) => sendResponse(state))
      .catch((err) => sendResponse({ enabled: false, allowedVideoIds: [], error: String(err) }));
    return true;
  }

  if (message?.type === 'ADD_ALLOWED_VIDEO') {
    getStoredState()
      .then(async ({ enabled, allowedVideoIds }) => {
        const videoId = parseVideoId(message.value);
        if (!videoId) {
          sendResponse({ success: false, error: 'Please enter a valid YouTube video link or 11-character video ID.' });
          return;
        }

        if (allowedVideoIds.includes(videoId)) {
          sendResponse({ success: true, allowedVideoIds, added: false });
          return;
        }

        const nextAllowed = [...allowedVideoIds, videoId];
        await setBlockState(enabled, nextAllowed);
        sendResponse({ success: true, allowedVideoIds: nextAllowed, added: true });
      })
      .catch((err) => sendResponse({ success: false, error: String(err) }));
    return true;
  }

  if (message?.type === 'REMOVE_ALLOWED_VIDEO') {
    getStoredState()
      .then(async ({ enabled, allowedVideoIds }) => {
        const videoId = String(message.videoId ?? '').trim();
        if (!videoId) {
          sendResponse({ success: false, error: 'Missing video ID.' });
          return;
        }

        const nextAllowed = allowedVideoIds.filter((id) => id !== videoId);
        await setBlockState(enabled, nextAllowed);
        sendResponse({ success: true, allowedVideoIds: nextAllowed });
      })
      .catch((err) => sendResponse({ success: false, error: String(err) }));
    return true;
  }
});
