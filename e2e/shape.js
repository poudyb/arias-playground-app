const { PAGES } = require('./changed');

const SCREENS = {
  'iPad Air sideways': [1180, 715],
  'iPad mini sideways': [1133, 640],
  'old iPad sideways': [1024, 660],
  'old iPad upright': [768, 930],
  'iPad mini upright': [744, 1030],
  'iPhone upright': [390, 664],
  'iPhone sideways': [750, 340],
  'small iPhone upright': [375, 547],
  'small iPhone sideways': [667, 320]
};

function hardestLevels() {
  const get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (key) {
    if (/ladder|rung|Friends_/i.test(key)) return '{"rung":99,"hits":0,"misses":0}';
    if (key === 'ariaMemorySession:level') return '{"level":6}';
    return get.call(this, key);
  };
}

async function lookForSpills() {
  document.getAnimations().forEach(function (motion) {
    if (motion instanceof CSSTransition) motion.finish();
  });
  await new Promise(function (done) { new ResizeObserver(done).observe(document.body); });
  const shows = function (el) { return el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const nameOf = function (el) { return el.id || el.className || el.tagName; };
  const draws = function (el) {
    const style = getComputedStyle(el);
    return el.tagName === 'IMG' || el.textContent.trim() !== '' || style.backgroundImage !== 'none' || style.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(style.borderTopWidth) > 0;
  };
  const spills = [];
  const page = document.scrollingElement;
  if (page.scrollHeight > innerHeight + 1) spills.push('the page is ' + (page.scrollHeight - innerHeight) + ' too tall');
  if (page.scrollWidth > innerWidth + 1) spills.push('the page is ' + (page.scrollWidth - innerWidth) + ' too wide');
  document.querySelectorAll('body *').forEach(function (el) {
    const style = getComputedStyle(el);
    if (/auto|scroll/.test(style.overflowX + style.overflowY) && el.scrollHeight > el.clientHeight + 1 && shows(el)) spills.push(nameOf(el) + ' scrolls');
    if (!/^(none|pan-y)$/.test(style.touchAction)) spills.push(nameOf(el) + ' can be pinched');
  });
  document.querySelectorAll('button, a, select, .session-end-card, .grown-ups__card').forEach(function (el) {
    const box = el.getBoundingClientRect();
    if (!box.width || !shows(el) || el.closest('.is-away, #chase-arena')) return;
    if (box.top < -1 || box.left < -1 || box.bottom > innerHeight + 1 || box.right > innerWidth + 1) spills.push(nameOf(el) + ' is cut off');
  });
  const corners = [...document.querySelectorAll('#link-home, .mode-btn, .cat-btn')].filter(shows);
  document.querySelectorAll('#app-main *, .view-freeplay--quiz *').forEach(function (el) {
    if (el.children.length || el.tagName === 'CANVAS' || el.closest('svg') || !shows(el) || !draws(el)) return;
    const box = el.getBoundingClientRect();
    const covered = corners.find(function (corner) {
      const edge = corner.getBoundingClientRect();
      return Math.min(box.right, edge.right) - Math.max(box.left, edge.left) > 2 && Math.min(box.bottom, edge.bottom) - Math.max(box.top, edge.top) > 2;
    });
    if (covered) spills.push(nameOf(el) + ' runs into ' + covered.textContent.trim());
  });
  document.querySelectorAll('.animal-tile, .shape-tile').forEach(function (tile) {
    const name = tile.querySelector('.animal-tile__name, .shape-tile__name');
    if (!shows(name) || name.offsetWidth < 2) return;
    const picture = document.createRange();
    picture.selectNodeContents(tile.firstElementChild);
    const box = picture.getBoundingClientRect();
    const tall = Math.min(box.height, parseFloat(getComputedStyle(tile.firstElementChild).fontSize));
    const words = document.createRange();
    words.selectNodeContents(name);
    if (box.top + (box.height + tall) / 2 > name.getBoundingClientRect().top + 2) spills.push(name.textContent + ' is under its picture');
    if (words.getBoundingClientRect().width > tile.clientWidth) spills.push(name.textContent + ' is wider than its tile');
  });
  return spills;
}

async function spillsOn(screens, page, where) {
  const found = [];
  for (const [screen, [width, height]] of Object.entries(screens)) {
    await page.setViewportSize({ width, height });
    await page.clock.runFor(100);
    const spills = await page.evaluate(lookForSpills);
    if (spills.length) found.push(where + ' on an ' + screen + ': ' + spills.slice(0, 4).join(', '));
  }
  return found;
}

function sayItTurnedTooSoon() {
  window.addEventListener('resize', function (event) {
    if (event.isTrusted) event.stopImmediatePropagation();
  }, true);
}

async function turn(page) {
  const { width, height } = page.viewportSize();
  await page.evaluate(function () { window.dispatchEvent(new Event('resize')); });
  await page.setViewportSize({ width: height, height: width });
}

function outOfShape(page) {
  return page.evaluate(function () {
    const wrong = Array.from(document.querySelectorAll('canvas:not(.season-pile), .season-pile.is-there')).filter(function (canvas) {
      const box = canvas.getBoundingClientRect();
      return box.width > 1 && box.height > 1 && Math.abs(canvas.width / canvas.height / (box.width / box.height) - 1) > 0.02;
    }).map(function (canvas) { return canvas.id || canvas.className; });
    const field = document.getElementById('maze-field');
    if (field) {
      const stage = document.getElementById('maze-stage');
      const fills = Math.max(field.offsetWidth / stage.clientWidth, field.offsetHeight / stage.clientHeight);
      if (fills > 1 || fills < 0.8) wrong.push('the maze fills ' + fills.toFixed(2));
    }
    const row = document.getElementById('walk-row');
    if (row && typeof board !== 'undefined' && board) {
      const across = parseFloat(row.style.getPropertyValue('--slot')) * board.things.length / row.clientWidth;
      if (Math.abs(across - 1) > 0.02) wrong.push('the walk is ' + across.toFixed(2) + ' of its row');
    }
    if (document.documentElement.scrollWidth > window.innerWidth) wrong.push('the page is wider than the screen');
    return wrong;
  });
}

module.exports = { PAGES, SCREENS, hardestLevels, spillsOn, sayItTurnedTooSoon, turn, outOfShape };
