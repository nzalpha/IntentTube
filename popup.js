/**
 * Popup UI: show current block state and handle toggle.
 */

const statusEl = document.getElementById('status');
const statusTextEl = document.getElementById('statusText');
const toggleBtn = document.getElementById('toggle');

function setUI(blocked) {
  const isBlocked = blocked === true;
  statusEl.className = 'status ' + (isBlocked ? 'blocked' : 'unblocked');
  statusTextEl.textContent = isBlocked ? 'Blocked' : 'Unblocked';
  toggleBtn.textContent = isBlocked ? 'Unblock YouTube' : 'Block YouTube';
  toggleBtn.setAttribute('aria-label', isBlocked ? 'Unblock YouTube' : 'Block YouTube');
}

function updateState() {
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (chrome.runtime.lastError) {
      statusTextEl.textContent = 'Error';
      return;
    }
    setUI(response?.enabled ?? false);
  });
}

toggleBtn.addEventListener('click', () => {
  const nextBlocked = statusEl.classList.contains('unblocked');
  chrome.runtime.sendMessage({ type: 'TOGGLE_BLOCK', enabled: nextBlocked }, (response) => {
    if (chrome.runtime.lastError || !response?.success) {
      return;
    }
    setUI(nextBlocked);
  });
});

updateState();
