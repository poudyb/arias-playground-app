const LEFT_ALONE_MS = 60 * 1000;
const LAST_ROUND_TOUCHES = ['pointerdown', 'pointerup', 'keydown'];
const SUMMARY_COLUMNS = [1, 2, 3];
const SUMMARY_EASY_TO_READ = 0.8;

function fitSummary(overlay) {
  const card = overlay.querySelector('.session-end-card');
  const edges = getComputedStyle(overlay);
  const room = overlay.clientHeight - parseFloat(edges.paddingTop) - parseFloat(edges.paddingBottom);
  card.style.zoom = 1;
  let best = { shrink: 0 };
  for (const columns of SUMMARY_COLUMNS) {
    card.style.setProperty('--columns', columns);
    const shrink = Math.min(1, room / card.offsetHeight);
    if (shrink > best.shrink) best = { columns, shrink };
    if (best.shrink >= SUMMARY_EASY_TO_READ) break;
  }
  card.style.setProperty('--columns', best.columns);
  card.style.zoom = best.shrink;
}

function createTimedSession(options) {
  const {
    sessionKey,
    statsKey,
    defaultStats,
    normalizeStats,
    stopGame,
    renderSummary,
    timerEl = document.getElementById('play-timer'),
    overlayEl = document.getElementById('session-end-overlay'),
    boardEl = document.getElementById('session-end-stats')
  } = options;

  let playLimitEndsAt = null;
  let sessionEnded = false;
  let sessionTickId = null;
  let stats = defaultStats();
  let lastTimerText = '';
  let lastPlayedAt = 0;

  function shouldTrackStats() {
    return playLimitEndsAt != null && !sessionEnded;
  }

  function persistStats() {
    if (!shouldTrackStats()) return;
    try {
      sessionStorage.setItem(statsKey, JSON.stringify(stats));
    } catch (_) {}
  }

  function mutateStats(mutator) {
    if (!shouldTrackStats()) return;
    mutator(stats);
    persistStats();
  }

  function loadStatsFromStorage() {
    try {
      const raw = sessionStorage.getItem(statsKey);
      stats = raw ? normalizeStats(JSON.parse(raw)) : defaultStats();
    } catch (_) {
      stats = defaultStats();
    }
  }

  function clearPlaySessionStorage(alsoEndPlayLimit) {
    try {
      sessionStorage.removeItem(statsKey);
      sessionStorage.removeItem(sessionKey + ':mode');
    } catch (_) {}
    if (alsoEndPlayLimit) endPlayLimit();
  }

  function storedEndsAt() {
    const deadline = readPlayDeadline();
    return deadline ? deadline.endsAt : null;
  }

  function initPlaySession() {
    playLimitEndsAt = storedEndsAt();
    if (playLimitEndsAt == null) {
      stats = defaultStats();
      try {
        sessionStorage.removeItem(statsKey);
      } catch (_) {}
      return;
    }
    loadStatsFromStorage();
    if (Date.now() >= playLimitEndsAt) onSessionTimeUp();
  }

  function resume() {
    if (storedEndsAt() !== playLimitEndsAt) return false;
    if (playLimitEndsAt != null && Date.now() >= playLimitEndsAt) onSessionTimeUp();
    else updatePlayTimerUi();
    return true;
  }

  function formatTimeLeft(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return minutes + ':' + (remainder < 10 ? '0' : '') + remainder;
  }

  function onTouch() {
    if (!document.querySelector('.mode-btn.active[data-endless]')) lastPlayedAt = Date.now();
  }

  function stepLastRound() {
    showTimerText('Last round');
    if (Date.now() - Math.max(playLimitEndsAt, lastPlayedAt) >= LEFT_ALONE_MS) onSessionTimeUp();
  }

  function endsHere() {
    if (playLimitEndsAt != null && Date.now() >= playLimitEndsAt) onSessionTimeUp();
    return sessionEnded;
  }

  function onSessionTimeUp() {
    if (sessionEnded) return;
    sessionEnded = true;

    if (sessionTickId != null) {
      clearInterval(sessionTickId);
      sessionTickId = null;
    }
    LAST_ROUND_TOUCHES.forEach(function(type) { window.removeEventListener(type, onTouch, true); });

    stopGame();
    document.body.classList.add('session-ended');

    if (timerEl) {
      timerEl.classList.remove('is-visible');
      timerEl.textContent = '';
      lastTimerText = '';
    }
    if (overlayEl) overlayEl.setAttribute('aria-hidden', 'false');
    if (boardEl) {
      boardEl.innerHTML = '';
      renderSummary(boardEl, stats);
    }
    if (overlayEl) {
      new ResizeObserver(function() { fitSummary(overlayEl); }).observe(overlayEl);
      BEDTIME.tuckIn(overlayEl, playLimitEndsAt);
    }
  }

  function showTimerText(next) {
    if (next === lastTimerText) return;
    if (lastTimerText === '') timerEl.classList.add('is-visible');
    timerEl.textContent = next;
    lastTimerText = next;
  }

  function updatePlayTimerUi() {
    if (!timerEl) return;
    if (!playLimitEndsAt || sessionEnded) {
      if (lastTimerText !== '') {
        timerEl.classList.remove('is-visible');
        timerEl.textContent = '';
        lastTimerText = '';
      }
      return;
    }

    const left = playLimitEndsAt - Date.now();
    if (left <= 0) {
      stepLastRound();
      return;
    }
    const deadline = left <= BEDTIME_HEADS_UP_MS ? readPlayDeadline() : null;
    if (deadline) BEDTIME.headsUp(deadline);
    showTimerText(formatTimeLeft(left) + ' left');
  }

  function startSessionTimerIfNeeded() {
    if (!playLimitEndsAt || sessionEnded) return;
    LAST_ROUND_TOUCHES.forEach(function(type) { window.addEventListener(type, onTouch, true); });
    updatePlayTimerUi();
    sessionTickId = setInterval(updatePlayTimerUi, 1000);
  }

  return {
    clearPlaySessionStorage,
    endsHere,
    initPlaySession,
    isSessionEnded() {
      return sessionEnded;
    },
    mutateStats,
    resume,
    shouldTrackStats,
    startSessionTimerIfNeeded
  };
}

function readSessionMode(sessionKey, fallback) {
  try {
    return sessionStorage.getItem(sessionKey + ':mode') || fallback;
  } catch (_) {
    return fallback;
  }
}

function rememberSessionMode(sessionKey, mode) {
  try {
    sessionStorage.setItem(sessionKey + ':mode', mode);
  } catch (_) {}
}

function saveRoundState(key, state) {
  try {
    if (state == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(state));
  } catch (_) {}
}

function loadRoundState(key) {
  try {
    const s = sessionStorage.getItem(key);
    return s ? JSON.parse(s) : null;
  } catch (_) { return null; }
}

function isValidIndex(value, poolSize) {
  return typeof value === 'number' && value >= 0 && value < poolSize;
}

function isValidIndexArray(arr, length, poolSize) {
  return Array.isArray(arr) && arr.length === length &&
    arr.every(function(i) { return isValidIndex(i, poolSize); });
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { isValidIndex, isValidIndexArray };
}
