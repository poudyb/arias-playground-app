const { readFileSync } = require('node:fs');
const path = require('node:path');
const { SIZES, test, expect } = require('./play');
const { PAGES, SCREENS, hardestLevels, spillsOn } = require('./shape');

const GAMES_WITH_A_SUMMARY = PAGES.filter(function (page) {
  return page !== 'index.html' && readFileSync(path.join(__dirname, '..', page), 'utf8').includes('shared/session.js');
});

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

async function openHomeAtChristmas(page) {
  await page.addInitScript(function () { Object.defineProperty(navigator, 'standalone', { value: false }); });
  await page.goto('/index.html?season=christmas');
  await page.clock.runFor(300);
}

test.describe('on every screen', { tag: '@after-push' }, function () {
  test.use(SIZES['ipad-landscape']);

  for (const file of PAGES) {
    for (const level of ['first', 'hardest']) {
      test('nothing scrolls, pinches or is cut off at the ' + level + ' level, ' + file, async ({ page }) => {
        if (level === 'hardest') await page.addInitScript(hardestLevels);
        const found = [];
        await page.goto('/' + file);
        await page.clock.runFor(300);
        found.push(...await spillsOn(SCREENS, page, file));
        const who = page.locator('.who-card').first();
        if (await who.isVisible()) await who.evaluate(function (card) { card.click(); });
        for (const mode of await page.locator('.mode-btn, .cat-btn').all()) {
          const name = await mode.textContent();
          await mode.evaluate(function (button) { button.click(); });
          await page.clock.runFor(300);
          found.push(...await spillsOn(SCREENS, page, file + ' ' + name));
        }
        expect(found).toEqual([]);
      });
    }
  }

  test('the home page fits in its Christmas clothes too', async ({ page }) => {
    await openHomeAtChristmas(page);
    expect(await spillsOn(SCREENS, page, 'home')).toEqual([]);
  });

  test('how to add it to the home screen fits at Christmas too', async ({ page }) => {
    await openHomeAtChristmas(page);
    await page.locator('#add-app').evaluate(function (button) { button.click(); });
    await expect(page.locator('#add-app-steps')).toBeVisible();
    expect(await spillsOn(SCREENS, page, 'how to add it to the home screen')).toEqual([]);
  });

  for (const file of GAMES_WITH_A_SUMMARY) {
    test('a long session has a summary that fits, with the way out in reach, ' + file, async ({ page, proof }) => {
      await page.goto('/index.html');
      const { key, stats } = await page.evaluate(function (file) {
        const game = ACTIVITIES.find(function (game) { return document.getElementById('tile-' + game.id).getAttribute('href') === file; });
        return { key: game.statsKey, stats: game.defaultStats() };
      }, file);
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
      await proof('summary');
      const found = await spillsOn(SCREENS, page, file + ' summary');
      await page.locator('#grown-ups').click();
      found.push(...await spillsOn(SCREENS, page, file + ' way out'));
      expect(found).toEqual([]);
    });
  }
});
