/**
 * YouTube Blocker - Service Worker (Manifest V3)
 * Manages dynamic blocking rules and persisted state.
 */

const RULE_IDS = [1, 2];
const STORAGE_KEY = 'youtubeBlockEnabled';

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

/**
 * Remove any existing dynamic rules from previous versions before applying
 * the currently supported rules. This prevents stale/invalid rules from
 * breaking updates (e.g. malformed legacy regexFilter rules).
 */
async function resetDynamicRules() {
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  if (existingRules.length === 0) {
    return;
  }

  await chrome.declarativeNetRequest.updateDynamicRules({
    addRules: [],
    removeRuleIds: existingRules.map((rule) => rule.id)
  });
}

/**
 * Apply or remove blocking rules based on enabled state.
 * @param {boolean} enabled - Whether YouTube should be blocked
 */
async function setBlockState(enabled) {
  await resetDynamicRules();

  if (enabled) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      addRules: getBlockRules(),
      removeRuleIds: []
    });
  }

  await chrome.storage.local.set({ [STORAGE_KEY]: enabled });
}

/**
 * Initialize: load saved state and apply rules when service worker starts.
 */
chrome.runtime.onInstalled.addListener(async () => {
  const { [STORAGE_KEY]: enabled } = await chrome.storage.local.get(STORAGE_KEY);
  const isBlocked = enabled === true;
  await setBlockState(isBlocked);
});

/**
 * Ensure rules match stored state when service worker wakes (e.g. after restart).
 */
chrome.runtime.onStartup.addListener(async () => {
  const { [STORAGE_KEY]: enabled } = await chrome.storage.local.get(STORAGE_KEY);
  await setBlockState(enabled === true);
});

/**
 * Handle messages from popup to toggle block state.
 */
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'TOGGLE_BLOCK') {
    setBlockState(message.enabled)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: String(err) }));
    return true; // keep channel open for async sendResponse
  }
  if (message?.type === 'GET_STATE') {
    chrome.storage.local.get(STORAGE_KEY).then((data) => {
      sendResponse({ enabled: data[STORAGE_KEY] === true });
    });
    return true;
  }
});
