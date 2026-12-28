const { atEverySize, expect } = require('./play');
const { PAGES, sayItTurnedTooSoon, turn, outOfShape } = require('./shape');

atEverySize(function (test) {
  for (const name of PAGES) {
    test('turning the screen over and back leaves it in shape, ' + name, { tag: '@after-push' }, async ({ page, press, hasTouch }) => {
      if (!hasTouch) return;
      await page.addInitScript(sayItTurnedTooSoon);
      await page.goto('/' + name + '?season=christmas');
      const who = page.locator('.who-card').first();
      if (await who.isVisible()) await press(who);
      await page.clock.runFor(800);
      expect(await outOfShape(page), name + ' before').toEqual([]);
      for (const turned of [' turned', ' turned back']) {
        await turn(page);
        await expect.poll(async function () {
          await page.clock.runFor(200);
          return outOfShape(page);
        }, { message: name + turned }).toEqual([]);
      }
    });
  }

  test('Dots: after a turn and back, a dot is round and answers where it is drawn', { tag: '@core' }, async ({ page, press, hasTouch, proof }) => {
    if (!hasTouch) return;
    await page.addInitScript(sayItTurnedTooSoon);
    await page.goto('/dots.html?season=none');
    await page.clock.runFor(1500);
    const round = function () {
      return page.evaluate(function () {
        const box = canvasEl.getBoundingClientRect();
        return Math.abs(canvasEl.width / box.width - canvasEl.height / box.height) < 0.02 && Math.abs(view.x * 2 + (picture.box.x * 2 + picture.box.w) * view.u - box.width) < 1;
      });
    };
    for (const name of ['turned', 'turned-back']) {
      await turn(page);
      await expect.poll(round, { message: name }).toBe(true);
      await page.clock.runFor(100);
      await proof(name);
    }
    const first = await page.evaluate(function () { return toPx(picture.points[picture.dots[0]]); });
    await press(page.locator('#puzzle-canvas'), { position: { x: first[0], y: first[1] } });
    expect(await page.evaluate(function () { return picture.at; })).toBe(1);
  });
});
