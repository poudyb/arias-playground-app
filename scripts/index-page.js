const playLimit = document.getElementById('play-limit');
const customWrap = document.getElementById('custom-minutes-wrap');
const customMinutes = document.getElementById('custom-minutes');
const lockOverlay = document.getElementById('session-end-overlay');
const grownUpsButton = document.getElementById('grown-ups');
const audio = createAudioFeedback();
let watchedEndsAt = null;
let deadlineTimer = null;

function openFromTiles() {
  ACTIVITIES.forEach(function(activity) {
    document.getElementById('tile-' + activity.id).addEventListener('click', function(event) {
      event.preventDefault();
      navigateToActivity(activity, event.currentTarget.href);
    });
  });
}

function syncCustomVisibility() {
  customWrap.hidden = playLimit.value !== 'custom';
}

function persistPlayLimitUi() {
  try {
    sessionStorage.setItem(PLAY_LIMIT_UI_KEY, JSON.stringify({
      selectValue: playLimit.value,
      customMinutes: customMinutes.value
    }));
  } catch (_) {}
}

function showPlayLimit(minutes) {
  if (minutes === 5 || minutes === 10 || minutes === 15) {
    playLimit.value = String(minutes);
  } else {
    playLimit.value = 'custom';
    customMinutes.value = String(minutes);
  }
  syncCustomVisibility();
  persistPlayLimitUi();
}

function restorePlayLimitUiFromStorage() {
  const running = readPlayDeadline();
  if (running) {
    showPlayLimit(running.limitMinutes);
    return;
  }
  try {
    const raw = sessionStorage.getItem(PLAY_LIMIT_UI_KEY);
    if (!raw) return;
    const payload = JSON.parse(raw);
    if (payload.selectValue) playLimit.value = payload.selectValue;
    if (payload.customMinutes != null) customMinutes.value = payload.customMinutes;
    syncCustomVisibility();
  } catch (_) {}
}

function resolveMinutes() {
  if (playLimit.value === 'unlimited') return null;
  if (playLimit.value === 'custom') {
    let minutes = parseInt(customMinutes.value, 10);
    if (Number.isNaN(minutes) || minutes < 1) minutes = 1;
    if (minutes > 180) minutes = 180;
    return minutes;
  }
  const preset = parseInt(playLimit.value, 10);
  return !Number.isNaN(preset) && preset > 0 ? preset : null;
}

function setLocked(locked) {
  document.body.classList.toggle('session-ended', locked);
  lockOverlay.setAttribute('aria-hidden', String(!locked));
  if (locked) BEDTIME.tuckIn(lockOverlay, watchedEndsAt);
  else BEDTIME.wake();
}

function watchPlayDeadline() {
  clearTimeout(deadlineTimer);
  const running = readPlayDeadline();
  watchedEndsAt = running ? running.endsAt : null;
  if (!running) return;
  const left = running.endsAt - Date.now();
  if (left <= 0) setLocked(true);
  else deadlineTimer = setTimeout(watchPlayDeadline, left);
}

function applyPlayLimit(deadline) {
  writePlayDeadline(deadline);
  persistPlayLimitUi();
  watchPlayDeadline();
}

function chooseLimit() {
  syncCustomVisibility();
  const running = readPlayDeadline();
  const next = nextPlayDeadline(running, resolveMinutes(), Date.now());
  if (!liftsPlayDeadline(running, next)) {
    applyPlayLimit(next);
    return;
  }
  const chosen = { selectValue: playLimit.value, customMinutes: customMinutes.value };
  showPlayLimit(running.limitMinutes);
  GROWN_UPS.ask(function() {
    playLimit.value = chosen.selectValue;
    customMinutes.value = chosen.customMinutes;
    syncCustomVisibility();
    applyPlayLimit(nextPlayDeadline(null, resolveMinutes(), Date.now()));
  });
}

function navigateToActivity(activity, href) {
  persistPlayLimitUi();
  if (!readPlayDeadline()) writePlayDeadline(nextPlayDeadline(null, resolveMinutes(), Date.now()));

  try {
    sessionStorage.removeItem(activity.sessionKey + ':mode');
    sessionStorage.setItem(activity.statsKey, JSON.stringify(activity.defaultStats()));
  } catch (_) {}

  window.location.href = href;
}

playLimit.addEventListener('change', function() {
  const running = readPlayDeadline();
  if (playLimit.value !== 'custom') {
    chooseLimit();
    return;
  }
  if (running) customMinutes.value = String(running.limitMinutes);
  syncCustomVisibility();
  persistPlayLimitUi();
  customMinutes.focus();
  customMinutes.select();
});
customMinutes.addEventListener('input', persistPlayLimitUi);
customMinutes.addEventListener('change', chooseLimit);

grownUpsButton.addEventListener('click', function() {
  GROWN_UPS.ask(function() {
    endPlayLimit();
    playLimit.value = 'unlimited';
    syncCustomVisibility();
    setLocked(false);
    watchPlayDeadline();
  });
});

window.addEventListener('pageshow', function(event) {
  if (!event.persisted) return;
  const running = readPlayDeadline();
  if ((running ? running.endsAt : null) !== watchedEndsAt) window.location.reload();
  else watchPlayDeadline();
});

function tickClockTile() {
  const tile = document.getElementById('tile-clock');
  if (!tile) return;
  const art = tile.querySelector('.game-tile__art');
  if (!art) return;
  const now = new Date();
  let h = now.getHours() % 12;
  if (h === 0) h = 12;
  const m = now.getMinutes();
  const mm = m < 10 ? '0' + m : String(m);
  art.innerHTML =
    '<span class="game-tile__art__digit">' + h + '</span>' +
    '<span class="game-tile__art__digit game-tile__art__digit--colon">:</span>' +
    '<span class="game-tile__art__digit">' + mm + '</span>';
  const msUntilNextMinute = 60000 - (now.getSeconds() * 1000 + now.getMilliseconds());
  setTimeout(tickClockTile, msUntilNextMinute);
}

// The blue day says so, and starts with a bang the first time the page is opened.
// Tapping the title does it again.
function greetBlueFifteen() {
  if (!BLUE_FIFTEEN.on) return;
  document.querySelector('#tile-numbers .game-tile__art').textContent = '15';
  document.querySelector('.portal-sub').textContent = 'Happy Blue Fifteen Day, Aria!';
  document.querySelector('.portal-header').addEventListener('click', function() { BLUE_FIFTEEN.finale(); });
  try {
    if (sessionStorage.getItem('ariaBlueFifteenGreeted')) return;
    sessionStorage.setItem('ariaBlueFifteenGreeted', '1');
  } catch (_) {}
  window.setTimeout(function() { BLUE_FIFTEEN.finale(); }, 900);
}

function offerHomeScreen() {
  if (navigator.standalone !== false || !window.matchMedia('(pointer: coarse)').matches) return;
  const button = document.getElementById('add-app');
  const steps = document.getElementById('add-app-steps');
  button.hidden = false;
  button.addEventListener('click', function() { steps.hidden = false; });
  steps.addEventListener('click', function(event) {
    if (!event.target.closest('.grown-ups__card') || event.target.closest('.grown-ups__close')) steps.hidden = true;
  });
}

openFromTiles();
offerHomeScreen();
tickClockTile();
restorePlayLimitUiFromStorage();
watchPlayDeadline();
greetBlueFifteen();

if (navigator.standalone && navigator.storage) navigator.storage.persist();

if (location.protocol === 'https:' && navigator.serviceWorker) {
  window.addEventListener('load', function() { navigator.serviceWorker.register('sw.js'); });
}
