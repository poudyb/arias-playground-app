const PACE_KEY = 'ariaPace';
const PACE_WATCH_MS = 5000;
const PACE_LATE_MS = 40;
const PACE_MOST_PAGES = 8;

function addPaceGap(page, gap) {
  const was = page || { frames: 0, ms: 0, late: 0, longest: 0 };
  return {
    frames: was.frames + 1,
    ms: was.ms + gap,
    late: was.late + (gap > PACE_LATE_MS ? 1 : 0),
    longest: Math.max(was.longest, Math.round(gap))
  };
}

function paceOfToday(raw, today) {
  try {
    const kept = JSON.parse(raw);
    if (kept && kept.day === today && kept.pages) return kept;
  } catch (_) {}
  return { day: today, pages: {} };
}

function paceLines(kept, device) {
  const pages = Object.entries(kept.pages).filter(function ([, page]) { return page.frames > 0; });
  pages.sort(function ([, a], [, b]) { return b.late / b.frames - a.late / a.frames; });
  return [device].concat(pages.slice(0, PACE_MOST_PAGES).map(function ([name, page]) {
    return name + ': ' + Math.round(page.frames * 1000 / page.ms) + ' a second, ' + Math.round(page.late / page.frames * 100) + '% late, longest ' + page.longest + ' ms';
  }));
}

function watchPace() {
  const name = location.pathname.split('/').pop().replace('.html', '') || 'index';
  const today = new Date().toDateString();
  let page = null;
  let last = 0;
  let until = 0;
  let running = false;

  function read() {
    try { return paceOfToday(localStorage.getItem(PACE_KEY), today); } catch (_) { return paceOfToday(null, today); }
  }

  function save() {
    running = false;
    if (!page) return;
    const kept = read();
    kept.pages[name] = page;
    try { localStorage.setItem(PACE_KEY, JSON.stringify(kept)); } catch (_) {}
  }

  function frame(now) {
    if (!running) return;
    if (last) page = addPaceGap(page, now - last);
    last = now;
    if (now < until) requestAnimationFrame(frame);
    else save();
  }

  page = read().pages[name] || null;
  window.addEventListener('pointerdown', function () {
    until = performance.now() + PACE_WATCH_MS;
    if (running) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }, { capture: true, passive: true });
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });

  return {
    lines: function () {
      save();
      const version = navigator.userAgent.match(/Version\/([\d.]+)/);
      return paceLines(read(), (version ? 'Safari ' + version[1] : 'Not Safari') + ', ' + screen.width + ' × ' + screen.height + ' at ' + devicePixelRatio + 'x');
    }
  };
}

const PACE = typeof document === 'undefined' ? null : watchPace();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { addPaceGap, paceOfToday, paceLines };
}
