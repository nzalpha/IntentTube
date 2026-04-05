/**
 * Popup UI: show current block state, toggle, and manage allowed video links.
 */

const statusEl = document.getElementById('status');
const statusTextEl = document.getElementById('statusText');
const toggleBtn = document.getElementById('toggle');
const errorTextEl = document.getElementById('errorText');
const videoInputEl = document.getElementById('videoInput');
const addVideoBtn = document.getElementById('addVideo');
const videoListEl = document.getElementById('videoList');

function setUI(blocked) {
  const isBlocked = blocked === true;
  statusEl.className = 'status ' + (isBlocked ? 'blocked' : 'unblocked');
  statusTextEl.textContent = isBlocked ? 'Blocked' : 'Unblocked';
  toggleBtn.textContent = isBlocked ? 'Unblock YouTube' : 'Block YouTube';
  toggleBtn.setAttribute('aria-label', isBlocked ? 'Unblock YouTube' : 'Block YouTube');
}

function setError(message) {
  errorTextEl.textContent = message || '';
}

function renderVideos(videos) {
  videoListEl.innerHTML = '';
  if (!Array.isArray(videos) || videos.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'video-empty';
    empty.textContent = 'No allowed videos yet.';
    videoListEl.appendChild(empty);
    return;
  }

  videos.forEach((videoId) => {
    const item = document.createElement('div');
    item.className = 'video-item';

    const idText = document.createElement('span');
    idText.className = 'video-id';
    idText.textContent = videoId;

    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.type = 'button';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'REMOVE_ALLOWED_VIDEO', videoId }, (response) => {
        if (chrome.runtime.lastError || !response?.success) {
          setError(response?.error || chrome.runtime.lastError?.message || 'Failed to remove video.');
          return;
        }
        setError('');
        renderVideos(response.videos || []);
      });
    });

    item.appendChild(idText);
    item.appendChild(removeBtn);
    videoListEl.appendChild(item);
  });
}

function updateState() {
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (chrome.runtime.lastError) {
      setError('Could not load block state.');
      return;
    }
    setUI(response?.enabled ?? false);
  });
}

function loadAllowedVideos() {
  chrome.runtime.sendMessage({ type: 'GET_ALLOWED_VIDEOS' }, (response) => {
    if (chrome.runtime.lastError) {
      setError('Could not load allowed videos.');
      return;
    }
    renderVideos(response?.videos || []);
  });
}

toggleBtn.addEventListener('click', () => {
  const nextBlocked = statusEl.classList.contains('unblocked');
  chrome.runtime.sendMessage({ type: 'TOGGLE_BLOCK', enabled: nextBlocked }, (response) => {
    if (chrome.runtime.lastError || !response?.success) {
      setError(response?.error || chrome.runtime.lastError?.message || 'Failed to update state.');
      return;
    }
    setError('');
    setUI(nextBlocked);
  });
});

function addVideo() {
  const url = videoInputEl.value.trim();
  if (!url) {
    setError('Enter a YouTube video URL or ID first.');
    return;
  }

  chrome.runtime.sendMessage({ type: 'ADD_ALLOWED_VIDEO', url }, (response) => {
    if (chrome.runtime.lastError || !response?.success) {
      setError(response?.error || chrome.runtime.lastError?.message || 'Could not add video.');
      return;
    }

    setError('');
    videoInputEl.value = '';
    renderVideos(response.videos || []);
  });
}

addVideoBtn.addEventListener('click', addVideo);
videoInputEl.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    addVideo();
  }
});

updateState();
loadAllowedVideos();
