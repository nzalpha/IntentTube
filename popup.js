/**
 * Popup UI: show current block state, toggle it, and manage allowed videos.
 */

const statusEl = document.getElementById('status');
const statusTextEl = document.getElementById('statusText');
const toggleBtn = document.getElementById('toggle');
const allowInputEl = document.getElementById('allowInput');
const addAllowedBtn = document.getElementById('addAllowed');
const allowedListEl = document.getElementById('allowedList');
const errorEl = document.getElementById('error');

function setUI(blocked) {
  const isBlocked = blocked === true;
  statusEl.className = 'status ' + (isBlocked ? 'blocked' : 'unblocked');
  statusTextEl.textContent = isBlocked ? 'Blocked' : 'Unblocked';
  toggleBtn.textContent = isBlocked ? 'Unblock YouTube' : 'Block YouTube';
  toggleBtn.setAttribute('aria-label', isBlocked ? 'Unblock YouTube' : 'Block YouTube');
}

function setError(message = '') {
  errorEl.textContent = message;
}

function renderAllowedVideos(videoIds) {
  allowedListEl.textContent = '';

  if (!videoIds?.length) {
    const li = document.createElement('li');
    li.className = 'empty-state';
    li.textContent = 'No allowed videos yet.';
    allowedListEl.appendChild(li);
    return;
  }

  for (const videoId of videoIds) {
    const li = document.createElement('li');

    const link = document.createElement('a');
    link.href = `https://www.youtube.com/watch?v=${videoId}`;
    link.target = '_blank';
    link.rel = 'noreferrer noopener';
    link.textContent = videoId;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'remove-btn';
    removeBtn.textContent = 'Remove';
    removeBtn.setAttribute('aria-label', `Remove ${videoId}`);
    removeBtn.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'REMOVE_ALLOWED_VIDEO', videoId }, (response) => {
        if (chrome.runtime.lastError || !response?.success) {
          setError(response?.error || 'Could not remove video.');
          return;
        }
        setError('');
        renderAllowedVideos(response.allowedVideoIds ?? []);
      });
    });

    li.appendChild(link);
    li.appendChild(removeBtn);
    allowedListEl.appendChild(li);
  }
}

function updateState() {
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (chrome.runtime.lastError) {
      statusTextEl.textContent = 'Error';
      setError('Could not load extension state.');
      return;
    }

    setUI(response?.enabled ?? false);
    renderAllowedVideos(response?.allowedVideoIds ?? []);
  });
}

toggleBtn.addEventListener('click', () => {
  const nextBlocked = statusEl.classList.contains('unblocked');
  chrome.runtime.sendMessage({ type: 'TOGGLE_BLOCK', enabled: nextBlocked }, (response) => {
    if (chrome.runtime.lastError || !response?.success) {
      setError(response?.error || 'Could not update block state.');
      return;
    }
    setError('');
    setUI(nextBlocked);
  });
});

function handleAddAllowedVideo() {
  const value = allowInputEl.value.trim();
  if (!value) {
    setError('Please enter a YouTube link or video ID.');
    return;
  }

  chrome.runtime.sendMessage({ type: 'ADD_ALLOWED_VIDEO', value }, (response) => {
    if (chrome.runtime.lastError || !response?.success) {
      setError(response?.error || 'Could not add video.');
      return;
    }

    setError('');
    allowInputEl.value = '';
    renderAllowedVideos(response.allowedVideoIds ?? []);
  });
}

addAllowedBtn.addEventListener('click', handleAddAllowedVideo);
allowInputEl.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    handleAddAllowedVideo();
  }
});

updateState();
