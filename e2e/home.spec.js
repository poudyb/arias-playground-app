const { atEverySize, expect } = require('./play');

async function answerSlowly(page) {
  const asked = [];
  await page.route('**/*.html', async function (route) {
    asked.push(new URL(route.request().url()).pathname);
    await new Promise(function (done) { setTimeout(done, 2000); });
    await route.continue().catch(function () {});
  });
  return asked;
}

atEverySize(function (test) {
  test('tapping over and over on a slow connection still opens the game, and home again', async ({ page, hasTouch, proof }) => {
    const asked = await answerSlowly(page);
    const middle = async function (locator) {
      await locator.scrollIntoViewIfNeeded();
      const box = await locator.boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    };
    const tapAt = function (at) { return hasTouch ? page.touchscreen.tap(at[0], at[1]) : page.mouse.click(at[0], at[1]); };
    const pester = async function (at) {
      for (let i = 0; i < 5; i++) {
        await tapAt(at);
        await page.waitForTimeout(90);
      }
    };

    const letters = await middle(page.locator('a[href="alphabet.html"]'));
    const numbers = await middle(page.locator('a[href="numbers.html"]'));
    await pester(letters);
    await tapAt(numbers);
    await proof('opening');
    await page.waitForURL('/alphabet.html');
    expect(asked).toEqual(['/alphabet.html']);

    await pester(await middle(page.locator('.home-btn')));
    await page.waitForURL('/index.html');
    expect(asked).toEqual(['/alphabet.html', '/index.html']);
    await expect(page.locator('.is-opening')).toHaveCount(0);
  });

  test('the snow waits while the home page scrolls, and every card is drawn whole', async ({ page, proof }) => {
    await page.goto('/index.html?season=christmas');
    await page.clock.runFor(1500);
    await page.evaluate(function () {
      window.drawn = 0;
      const front = document.querySelector('.season-front').getContext('2d');
      const clear = front.clearRect;
      front.clearRect = function () {
        window.drawn += 1;
        return clear.apply(front, arguments);
      };
    });
    const counts = await page.evaluate(async function () {
      const nextFrame = function () { return new Promise(function (done) { requestAnimationFrame(done); }); };
      const drawnOver = async function (frames, eachFrame) {
        await nextFrame();
        eachFrame();
        await nextFrame();
        const before = window.drawn;
        for (let i = 0; i < frames; i++) {
          eachFrame();
          await nextFrame();
        }
        return window.drawn - before;
      };
      return {
        scrolling: await drawnOver(20, function () { window.scrollBy(0, 6); }),
        resting: await drawnOver(20, function () {}),
        scrolledTo: window.scrollY
      };
    });
    expect(counts.scrolledTo).toBeGreaterThan(60);
    expect(counts.scrolling, 'frames of snow drawn while scrolling').toBe(0);
    expect(counts.resting, 'frames of snow once it rests').toBeGreaterThan(5);
    const layers = await page.locator('.game-tile').evaluateAll(function (cards) {
      return cards.map(function (card) { return getComputedStyle(card).willChange; });
    });
    expect(new Set(layers)).toEqual(new Set(['transform']));
    await proof('scrolled');
  });
});
