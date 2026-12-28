const { SIZES, test, drawLess, expect } = require('./play');
const { PAGES, SCREENS, hardestLevels, spillsOn, sayItTurnedTooSoon, turn, outOfShape } = require('./shape');

const TIGHTEST = ['iPad mini sideways', 'small iPhone upright', 'small iPhone sideways'];
const TIGHT_SCREENS = Object.fromEntries(TIGHTEST.map(function (screen) { return [screen, SCREENS[screen]]; }));

const OPENS_PAST_ITS_FIRST_TAB = { 'clock.html': 'quiz' };

function partsThatFlash(page) {
  return page.locator('body *').evaluateAll(function (parts) {
    return parts.filter(function (part) { return getComputedStyle(part).webkitTapHighlightColor !== 'rgba(0, 0, 0, 0)'; })
      .map(function (part) { return part.id || part.getAttribute('class') || part.tagName; });
  });
}

async function pickAFriend(page) {
  const who = page.locator('.who-card').first();
  if (await who.isVisible()) await who.evaluate(function (card) { card.click(); });
}

async function tapTwice(page) {
  const { width, height } = page.viewportSize();
  await page.evaluate(function () {
    window.taps = { lifted: 0, left: 0 };
    window.addEventListener('touchend', function (event) {
      window.taps.lifted += 1;
      if (!event.defaultPrevented) window.taps.left += 1;
    });
    window.addEventListener('click', function (event) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }, true);
  });
  await page.touchscreen.tap(width / 2, height * 0.6);
  await page.touchscreen.tap(width / 2, height * 0.6);
  return page.evaluate(function () { return window.taps; });
}

test.describe('every page, once', function () {
  test.use(SIZES['ipad-landscape']);

  for (const file of PAGES) {
    test(file + ' opens on its goal, keeps its shape when turned and fits the tightest screens', { tag: '@core' }, async ({ page, open }) => {
      await drawLess(page);
      await page.addInitScript(hardestLevels);
      await open(file);
      await page.clock.runFor(300);
      const tabs = page.locator('.mode-btn');
      const goal = OPENS_PAST_ITS_FIRST_TAB[file] || await tabs.evaluateAll(function (all) { return all.length ? all[0].dataset.mode : null; });
      if (goal) await expect(page.locator('.mode-btn.active'), 'the tab it opens on').toHaveAttribute('data-mode', goal);
      expect(await partsThatFlash(page), 'parts where the browser flashes a square over her touch').toEqual([]);

      await pickAFriend(page);
      await page.clock.runFor(800);
      await page.evaluate(sayItTurnedTooSoon);
      for (const turned of ['turned', 'turned back']) {
        await turn(page);
        await expect.poll(async function () {
          await page.clock.runFor(200);
          return outOfShape(page);
        }, { message: turned, intervals: [20] }).toEqual([]);
      }
      const found = await spillsOn(TIGHT_SCREENS, page, 'at first');
      for (const mode of (await page.locator('.mode-btn, .cat-btn').all())) {
        const name = await mode.textContent();
        await mode.evaluate(function (button) { button.click(); });
        await page.clock.runFor(300);
        found.push(...await spillsOn(TIGHT_SCREENS, page, name));
      }
      expect(found).toEqual([]);
      expect(await tapTwice(page), 'two quick taps the browser could zoom in on').toEqual({ lifted: 2, left: 0 });
    });
  }
});
