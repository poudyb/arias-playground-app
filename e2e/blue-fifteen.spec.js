const { atEverySize, drawLess, expect } = require('./play');

const PAGES = ['index', 'alphabet', 'numbers', 'animals', 'shapes', 'colors', 'same-as', 'memory', 'walk', 'maze', 'clock', 'spelling',
  'calculator', 'write', 'paint', 'tangram', 'dots', 'fishing', 'animal-friends', 'opposites'];
const DAY = '?season=blue-fifteen-day';
const PYRAMID = '.blue-fifteen';

async function visit(page, name) {
  await page.goto('/' + name + '.html' + DAY);
  await page.clock.runFor(700);
}

function balls(page) {
  return page.evaluate(function () { return sessionStorage.getItem('ariaFifteenBalls'); });
}

let sizes = 0;

atEverySize(function (test) {
  const size = sizes++;

  for (const name of PAGES.filter(function (_, i) { return i % 3 === size; })) {
    test('the blue day is on the page, and nothing of it takes a tap, ' + name, { tag: '@after-push' }, async ({ page, proof }) => {
      await drawLess(page);
      await visit(page, name);
      await expect(page.locator('html')).toHaveAttribute('data-holiday', 'blue-fifteen-day');
      // With everything going off at once, too.
      await page.evaluate(function () { BLUE_FIFTEEN.finale(); });
      await page.clock.runFor(500);
      await expect(page.locator(PYRAMID)).toBeVisible();
      const inTheWay = await page.evaluate(function () {
        const found = [];
        for (let x = 8; x < innerWidth; x += 23) {
          for (let y = 8; y < innerHeight; y += 23) {
            const el = document.elementFromPoint(x, y);
            if (el && /season-|blue-fifteen/.test(el.className)) found.push(el.className + ' at ' + x + ',' + y);
          }
        }
        return found;
      });
      expect(inTheWay, name).toEqual([]);
      await proof(name);
    });
  }

  test('fifteen on a blue ball sets everything off, and on a green one it does not', async ({ page, press, proof }) => {
    await drawLess(page);
    for (const last of ['dot--a', 'dot--b']) {
      await visit(page, 'calculator');
      for (const key of '9+8=') await press(page.locator('.calc-key[data-key="' + key + '"]'));
      await page.clock.runFor(9000);
      const dots = page.locator('.tray--result .dot');
      await expect(dots).toHaveCount(17);
      await dots.evaluateAll(function (all) {
        return Promise.all(all.flatMap(function (dot) { return dot.getAnimations(); }).map(function (glide) { glide.finish(); return glide.finished; })).then(function () {});
      });
      // Any fourteen, with one of the wanted color kept for the fifteenth.
      const order = await dots.evaluateAll(function (all, last) {
        const kept = all.findIndex(function (dot) { return dot.classList.contains(last); });
        return all.map(function (_, i) { return i; }).filter(function (i) { return i !== kept; }).slice(0, 14).concat(kept);
      }, last);
      for (const i of order) {
        await press(dots.nth(i));
        await page.clock.runFor(60);
      }
      await expect(dots.nth(order[14])).toHaveText('15');
      await page.clock.runFor(300);
      // The balls keep their two colors: which is which is her game.
      expect(await dots.evaluateAll(function (all) { return all.filter(function (dot) { return dot.classList.contains('dot--b'); }).length; })).toBe(8);
      if (last === 'dot--b') {
        await expect(page.locator(PYRAMID)).toBeVisible();
        await proof('fifteen-on-blue');
        await page.clock.runFor(6000);
        await expect(page.locator(PYRAMID)).toBeHidden();
      } else {
        await expect(page.locator(PYRAMID)).toHaveCount(0);
      }
    }
  });

  test('each right answer adds a ball, and the fifteenth starts the pyramid again', async ({ page, press, proof }) => {
    await drawLess(page);
    await visit(page, 'numbers');
    const answer = async function () {
      await page.clock.runFor(400);
      await press(page.locator('.grid-btn[data-key="' + await page.locator('#letter').textContent() + '"]'));
    };
    await answer();
    expect(await balls(page)).toBe('1');
    await page.clock.runFor(1200);
    await expect(page.locator(PYRAMID)).toBeVisible();
    await proof('first-ball');

    // It goes with her from game to game.
    await page.evaluate(function () { sessionStorage.setItem('ariaFifteenBalls', '14'); });
    await visit(page, 'alphabet');
    await answer();
    expect(await balls(page)).toBe('0');
    await page.clock.runFor(1000);
    await proof('fifteenth-ball');
    await page.clock.runFor(900);
    await proof('all-fifteen');
    await page.clock.runFor(6000);
    await expect(page.locator(PYRAMID)).toBeHidden();
  });

  test('the games are about fifteen and blue', async ({ page, press, proof }) => {
    await drawLess(page);
    await visit(page, 'numbers');
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    await press(page.locator('.grid-btn[data-key="15"]'));
    await expect(page.locator('#letter')).toHaveText('15');
    await expect(page.locator(PYRAMID)).toBeVisible();

    await visit(page, 'dots');
    expect(await page.evaluate(function () { return dotLabel(mode, picture.dots.length); }), 'the number that closes the picture').toBe('15');
    await proof('dots');

    await visit(page, 'memory');
    await expect(page.locator('.memory-card').filter({ hasText: 'fifteen' })).toHaveCount(2);

    await visit(page, 'write');
    await press(page.locator('.mode-btn[data-mode="words"]'));
    await page.clock.runFor(2500);
    expect(await page.evaluate(function () { return sheet.word.word; })).toBe('15');
    await proof('write');

    await visit(page, 'clock');
    await press(page.locator('.mode-btn[data-mode="next"]'));
    await page.clock.runFor(500);
    expect(await page.evaluate(function () { return JSON.stringify(sessionStorage) + JSON.stringify(localStorage); })).toMatch(/\\"m\\":14/);
  });

  test('on any other day there is none of it', async ({ page }) => {
    await page.goto('/numbers.html');
    await expect(page.locator('.grid-btn')).toHaveCount(10);
    await page.evaluate(function () { BLUE_FIFTEEN.goodOne(); BLUE_FIFTEEN.finale(); });
    await page.clock.runFor(500);
    await expect(page.locator(PYRAMID)).toHaveCount(0);
    await page.clock.setSystemTime(new Date('2027-04-10T12:00:00'));
    await page.goto('/numbers.html');
    await expect(page.locator('.grid-btn')).toHaveCount(11);
  });
});
