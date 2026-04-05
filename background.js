/**
 * YouTube Blocker - Service Worker (Manifest V3)
 * Manages dynamic blocking rules and persisted state.
 */

const BLOCK_RULE_IDS = [1, 2];
const ALLOW_RULE_START_ID = 1000;
const STORAGE_BLOCK_KEY = 'youtubeBlockEnabled';
const STORAGE_ALLOWED_KEY = 'allowedVideoIds';

/**
 * Build redirect rules for YouTube domains.
 * Redirects main_frame requests to the extension's blocked page.
 */
function getBlockRules() {
  return [
    {
      id: BLOCK_RULE_IDS[0],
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
      id: BLOCK_RULE_IDS[1],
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

/**
 * Extract a YouTube video id from raw input.
 * Accepts full URLs or direct 11-char video IDs.
 * @param {string} raw
 * @returns {string | null}
 */
function extractVideoId(raw) {
  const input = String(raw || '').trim();
  if (!input) {
    return null;
  }

  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  let url;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase();

  if (host === 'youtu.be') {
    const id = url.pathname.slice(1).split('/')[0];
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  }

  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    if (url.pathname === '/watch') {
      const id = url.searchParams.get('v') || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (url.pathname.startsWith('/shorts/')) {
      const id = url.pathname.replace('/shorts/', '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
  }

  return null;
}

/**
 * Build allow rules for specific video IDs.
 * Allow rules must have higher priority than block redirect rules.
 * @param {string[]} videoIds
 */
function getAllowRules(videoIds) {
  return videoIds.map((videoId, index) => ({
    id: ALLOW_RULE_START_ID + index,
    priority: 2,
    action: { type: 'allow' },
    condition: {
      regexFilter: `^https?://(www\\.|m\\.)?(youtube\\.com/watch\\?v=|youtu\\.be/|youtube\\.com/shorts/)${videoId}([&#?].*)?$`,
      resourceTypes: ['main_frame']
    }
  }));
}

/**
 * Remove any existing dynamic rules, then apply the given ruleset.
 * @param {Array<object>} rules
 */
async function replaceDynamicRules(rules) {
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    addRules: rules,
    removeRuleIds: existingRules.map((rule) => rule.id)
  });
}

/**
 * Apply or remove blocking rules based on enabled state and current allowlist.
 * @param {boolean} enabled - Whether YouTube should be blocked
 */
async function setBlockState(enabled) {
  const { [STORAGE_ALLOWED_KEY]: allowed = [] } = await chrome.storage.local.get(STORAGE_ALLOWED_KEY);
  const allowRules = getAllowRules(Array.isArray(allowed) ? allowed : []);
  const rulesToApply = enabled ? [...getBlockRules(), ...allowRules] : [];

  await replaceDynamicRules(rulesToApply);
  await chrome.storage.local.set({ [STORAGE_BLOCK_KEY]: enabled });
}

/**
 * Initialize: load saved state and apply rules when service worker starts.
 */
async function initializeFromStorage() {
  const { [STORAGE_BLOCK_KEY]: enabled } = await chrome.storage.local.get(STORAGE_BLOCK_KEY);
  await setBlockState(enabled === true);
}

chrome.runtime.onInstalled.addListener(() => {
  initializeFromStorage();
});

/**
 * Ensure rules match stored state when service worker wakes (e.g. after restart).
 */
chrome.runtime.onStartup.addListener(() => {
  initializeFromStorage();
});

/**
 * Handle messages from popup.
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'TOGGLE_BLOCK') {
    setBlockState(message.enabled)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: String(err) }));
    return true;
  }

  if (message?.type === 'GET_STATE') {
    chrome.storage.local.get(STORAGE_BLOCK_KEY).then((data) => {
      sendResponse({ enabled: data[STORAGE_BLOCK_KEY] === true });
    });
    return true;
  }

  if (message?.type === 'GET_ALLOWED_VIDEOS') {
    chrome.storage.local.get(STORAGE_ALLOWED_KEY).then((data) => {
      const videos = Array.isArray(data[STORAGE_ALLOWED_KEY]) ? data[STORAGE_ALLOWED_KEY] : [];
      sendResponse({ videos });
    });
    return true;
  }

  if (message?.type === 'ADD_ALLOWED_VIDEO') {
    const videoId = extractVideoId(message.url);
    if (!videoId) {
      sendResponse({ success: false, error: 'Please enter a valid YouTube video URL (or ID).' });
      return false;
    }

    chrome.storage.local.get([STORAGE_ALLOWED_KEY, STORAGE_BLOCK_KEY]).then(async (data) => {
      const currentVideos = Array.isArray(data[STORAGE_ALLOWED_KEY]) ? data[STORAGE_ALLOWED_KEY] : [];
      if (!currentVideos.includes(videoId)) {
        currentVideos.push(videoId);
      }

      await chrome.storage.local.set({ [STORAGE_ALLOWED_KEY]: currentVideos });
      await setBlockState(data[STORAGE_BLOCK_KEY] === true);
      sendResponse({ success: true, videoId, videos: currentVideos });
    }).catch((err) => {
      sendResponse({ success: false, error: String(err) });
    });

    return true;
  }

  if (message?.type === 'REMOVE_ALLOWED_VIDEO') {
    const videoId = extractVideoId(message.videoId);
    if (!videoId) {
      sendResponse({ success: false, error: 'Invalid video ID.' });
      return false;
    }

    chrome.storage.local.get([STORAGE_ALLOWED_KEY, STORAGE_BLOCK_KEY]).then(async (data) => {
      const currentVideos = Array.isArray(data[STORAGE_ALLOWED_KEY]) ? data[STORAGE_ALLOWED_KEY] : [];
      const nextVideos = currentVideos.filter((id) => id !== videoId);

      await chrome.storage.local.set({ [STORAGE_ALLOWED_KEY]: nextVideos });
      await setBlockState(data[STORAGE_BLOCK_KEY] === true);
      sendResponse({ success: true, videos: nextVideos });
    }).catch((err) => {
      sendResponse({ success: false, error: String(err) });
    });

    return true;
  }
});
