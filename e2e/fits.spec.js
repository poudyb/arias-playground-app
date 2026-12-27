const { readdirSync } = require('node:fs');
const { SIZES, test, expect } = require('./play');

const PAGES = readdirSync('.').filter(function (file) { return file.endsWith('.html'); });
const PARTS = 6;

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

const TROUBLE = {
  ariaAlphabetStats: ['A', 'B', 'C', 'D', 'E', 'F'],
  ariaNumbersStats: ['11', '12', '13', '14', '16', '17'],
  ariaAnimalsStats: ['cow', 'pig', 'duck', 'cat', 'dog', 'frog'],
  ariaColorsStats: ['red', 'blue', 'green', 'yellow', 'orange', 'purple'],
  ariaShapesStats: ['circle', 'square', 'star', 'triangle', 'heart', 'diamond'],
  ariaClockStats: ['10:45', '3:15', '12:30', '4:05', '6:20', '9:50'],
  ariaSpellingStats: ['cat', 'dog', 'pig', 'sun', 'hat', 'bus'],
  ariaCalcStats: [4, 5, 6, 7, 8, 9],
  ariaPaintStats: ['green', 'orange', 'purple']
};

function hardestLevels() {
  const get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (key) {
    if (/ladder|rung|Friends_/i.test(key)) return '{"rung":99,"hits":0,"misses":0}';
    if (key === 'ariaMemorySession:level') return '{"level":6}';
    return get.call(this, key);
  };
}

function lookForSpills() {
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

function settle() {
  document.getAnimations().forEach(function (motion) {
    if (motion instanceof CSSTransition) motion.finish();
  });
  return new Promise(function (done) { new ResizeObserver(done).observe(document.body); });
}

async function spillsOnEveryScreen(page, where) {
  const found = [];
  for (const [screen, [width, height]] of Object.entries(SCREENS)) {
    await page.setViewportSize({ width, height });
    await page.clock.runFor(100);
    await page.evaluate(settle);
    const spills = await page.evaluate(lookForSpills);
    if (spills.length) found.push(where + ' on an ' + screen + ': ' + spills.slice(0, 4).join(', '));
  }
  return found;
}

test.describe('on every screen', function () {
  test.use(SIZES['ipad-landscape']);

  for (let part = 0; part < PARTS; part++) {
    const mine = PAGES.filter(function (_, i) { return i % PARTS === part; });

    for (const level of ['first', 'hardest']) {
      test('nothing scrolls, pinches or is cut off at the ' + level + ' level, part ' + (part + 1), async ({ page }) => {
        if (level === 'hardest') await page.addInitScript(hardestLevels);
        const found = [];
        for (const file of mine) {
          await page.goto('/' + file);
          await page.clock.runFor(300);
          found.push(...await spillsOnEveryScreen(page, file));
          const who = page.locator('.who-card').first();
          if (await who.isVisible()) await who.evaluate(function (card) { card.click(); });
          for (const mode of await page.locator('.mode-btn, .cat-btn').all()) {
            const name = await mode.textContent();
            await mode.evaluate(function (button) { button.click(); });
            await page.clock.runFor(300);
            found.push(...await spillsOnEveryScreen(page, file + ' ' + name));
          }
        }
        expect(found).toEqual([]);
      });
    }
  }

  test('the home page fits in its Christmas clothes too', async ({ page }) => {
    await page.addInitScript(function () { Object.defineProperty(navigator, 'standalone', { value: false }); });
    await page.goto('/index.html?season=christmas');
    await page.clock.runFor(300);
    expect(await spillsOnEveryScreen(page, 'home')).toEqual([]);
    await page.locator('#add-app').evaluate(function (button) { button.click(); });
    await expect(page.locator('#add-app-steps')).toBeVisible();
    expect(await spillsOnEveryScreen(page, 'how to add it to the home screen')).toEqual([]);
  });

  for (let part = 0; part < PARTS; part++) {
    test('a long session has a summary that fits, with the way out in reach, part ' + (part + 1), async ({ page, proof }) => {
      await page.goto('/index.html');
      const games = await page.evaluate(function () {
        return ACTIVITIES.map(function (game) {
          return { file: document.getElementById('tile-' + game.id).getAttribute('href'), key: game.statsKey, stats: game.defaultStats() };
        });
      });
      const found = [];
      for (const { file, key, stats } of games.filter(function (_, i) { return i % PARTS === part; })) {
        const long = JSON.stringify(stats, function (_, value) {
          if (value === false) return true;
          if (value === 0) return 14;
          return Array.isArray(value) ? TROUBLE[key] || [] : value;
        });
        await page.setViewportSize({ width: 1133, height: 640 });
        await page.evaluate(function ({ key, long }) {
          const endsAt = Date.now() - 1000;
          sessionStorage.setItem(key, long);
          localStorage.setItem(PORTAL_TIMER_KEY, JSON.stringify({ endsAt, limitMinutes: 5 }));
          noteBedtime(localStorage, endsAt, 'tucked');
        }, { key, long });
        await page.goto('/' + file);
        await page.clock.runFor(300);
        await expect(page.locator('#grown-ups')).toBeVisible();
        await proof('summary-' + file.replace('.html', ''));
        found.push(...await spillsOnEveryScreen(page, file + ' summary'));
      }
      await page.locator('#grown-ups').click();
      found.push(...await spillsOnEveryScreen(page, 'the way out'));
      expect(found).toEqual([]);
    });
  }
});
