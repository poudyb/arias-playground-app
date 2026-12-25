const { atEverySize, drawLess, expect } = require('./play');

const PAGES = ['index', 'alphabet', 'numbers', 'animals', 'shapes', 'colors', 'same-as', 'memory', 'walk', 'maze', 'clock', 'spelling',
  'calculator', 'write', 'paint', 'tangram', 'dots', 'fishing', 'animal-friends'];
const SEASONS = ['christmas'];

async function wear(page, name, season) {
  await page.goto('/' + name + '.html?season=' + season);
  await page.clock.runFor(1200);
}

// Where the things every game has are, to see that dressing it up moved none of them.
function places(page) {
  return page.evaluate(function () {
    return Array.from(document.querySelectorAll('.home-btn, .mode-btn, #app-main')).map(function (el) {
      const r = el.getBoundingClientRect();
      return [el.id || el.textContent, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(' ');
    });
  });
}

function whiteIn(page, selector) {
  return page.evaluate(function (selector) {
    const at = document.querySelector(selector).getBoundingClientRect();
    const pile = Array.from(document.querySelectorAll('.season-pile.is-there')).find(function (el) {
      const r = el.getBoundingClientRect();
      return r.left >= at.left - 2 && r.right <= at.right + 2 && r.top < at.top && r.bottom > at.top;
    });
    if (!pile) return 0;
    const pixels = pile.getContext('2d').getImageData(0, 0, pile.width, pile.height).data;
    let n = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 128) n += 1;
    return n / pile.width;
  }, selector);
}

atEverySize(function (test) {
  SEASONS.forEach(function (season) {
    [0, 1, 2].forEach(function (part) {
      test(season + ' is on every page and in the way of nothing, part ' + (part + 1), async ({ page, proof }) => {
        await drawLess(page);
        for (const name of PAGES.filter(function (_, i) { return i % 3 === part; })) {
          await wear(page, name, 'none');
          await expect(page.locator('.season-layer, .season-ledges')).toHaveCount(0);
          const before = await places(page);
          await wear(page, name, season);
          await expect(page.locator('html')).toHaveAttribute('data-season', season);
          await expect(page.locator('.season-front')).toHaveCount(1);
          expect(await page.locator('.season-pile.is-there').count(), 'things with something piled on them on ' + name).toBeGreaterThan(0);
          if (name !== 'index') expect(await places(page), name).toEqual(before);
          const inTheWay = await page.evaluate(function () {
            const found = [];
            for (let x = 8; x < innerWidth; x += 23) {
              for (let y = 8; y < innerHeight; y += 23) {
                const el = document.elementFromPoint(x, y);
                if (el && /season-/.test(el.className)) found.push(el.className + ' at ' + x + ',' + y);
              }
            }
            return found;
          });
          expect(inTheWay, name).toEqual([]);
          await proof(season + '-' + name);
        }
      });
    });
  });

  test('snow piles up on the calculator, and tumbles off when she presses a key', async ({ page, press, proof }) => {
    await drawLess(page);
    await wear(page, 'calculator', 'christmas');
    const key = page.getByRole('button', { name: 'seven', exact: true });
    const early = await whiteIn(page, '.calc');
    expect(early).toBeGreaterThan(0);
    await page.clock.runFor(40000);
    const later = await whiteIn(page, '.calc');
    expect(later).toBeGreaterThan(early * 1.25);
    await proof('piled-up');
    await press(key);
    await page.clock.runFor(300);
    expect(await whiteIn(page, '.calc')).toBeLessThan(later * 0.6);
    await expect(page.locator('.calc-screen')).toContainText('7');
    await proof('tumbled');
  });

  test('it comes and goes by the calendar', async ({ page }) => {
    for (const [day, season] of [['2026-11-28', null], ['2026-11-29', 'christmas'], ['2027-01-05', 'christmas'], ['2027-01-06', null]]) {
      await page.clock.setSystemTime(new Date(day + 'T12:00:00'));
      await page.goto('/index.html');
      expect(await page.locator('html').getAttribute('data-season'), day).toBe(season);
      await expect(page.locator('.season-front')).toHaveCount(season ? 1 : 0);
    }
  });
});
