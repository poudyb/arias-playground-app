const PORTAL_TIMER_KEY = 'ariaPortalPlayTimer';
const PLAY_LIMIT_UI_KEY = 'ariaPortalPlayLimitUi';

function parsePlayDeadline(raw) {
  try {
    const deadline = JSON.parse(raw);
    return deadline && Number.isFinite(deadline.endsAt) ? deadline : null;
  } catch (_) {
    return null;
  }
}

function playTimeIsUp(deadline, now) {
  return deadline != null && now >= deadline.endsAt;
}

function nextPlayDeadline(running, minutes, now) {
  if (minutes == null) return null;
  if (running && running.limitMinutes === minutes && now < running.endsAt) return running;
  return { endsAt: now + minutes * 60 * 1000, limitMinutes: minutes };
}

function liftsPlayDeadline(running, next) {
  return running != null && (next == null || next.endsAt > running.endsAt);
}

function readPlayDeadline() {
  try {
    return parsePlayDeadline(localStorage.getItem(PORTAL_TIMER_KEY));
  } catch (_) {
    return null;
  }
}

function writePlayDeadline(deadline) {
  try {
    if (deadline) localStorage.setItem(PORTAL_TIMER_KEY, JSON.stringify(deadline));
    else localStorage.removeItem(PORTAL_TIMER_KEY);
  } catch (_) {}
}

function endPlayLimit() {
  writePlayDeadline(null);
  try {
    sessionStorage.removeItem(PLAY_LIMIT_UI_KEY);
  } catch (_) {}
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parsePlayDeadline, playTimeIsUp, nextPlayDeadline, liftsPlayDeadline };
}
