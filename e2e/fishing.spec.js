const { atEverySize, drawLess, playUntil, expect } = require('./play');

// Taps a swimmer that `isOne` picks, once one is in plain view. It keeps
// swimming, so this looks and taps until the hook is on its way to that one.
async function tapSwimmer(page, isOne) {
  for (let tries = 0; tries < 30; tries++) {
    const at = await page.evaluate(function (isOne) {
      const wanted = new Function('s', 'return ' + isOne);
      const s = swimmers.find(function (s) {
        const c = centerOf(s);
        return s.state === 'swim' && wanted(s) && c.x > 50 && c.x < sea.w - 50 && swimmerAt(c.x, c.y, TOUCH_REACH_PX) === s;
      });
      if (!s) return null;
      const box = canvasEl.getBoundingClientRect();
      return { x: box.left + centerOf(s).x, y: box.top + centerOf(s).y, id: s.id };
    }, isOne);
    if (at) {
      await page.mouse.click(at.x, at.y);
      if (await page.evaluate(function (id) { return hook.chase && hook.chase.id === id || hook.fish && hook.fish.id === id; }, at.id)) return at.id;
    }
    await page.clock.runFor(300);
  }
  throw new Error('no swimmer to tap: ' + isOne);
}

atEverySize(function (test) {
  test('Free Play: a fish bites, leaps out, is counted, and is at home in My Fish', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('fishing.html');
    await page.clock.runFor(1200);
    await proof('pond');
    const before = await page.evaluate(function () { return tank.length; });
    await tapSwimmer(page, 's.look');
    await playUntil(page, function () { return !!hook.fish; }, 4000);
    await proof('on-the-line');
    await playUntil(page, function () { return catchShow && catchShow.said; }, 9000);
    await page.clock.runFor(300);
    await proof('caught');
    expect(await page.evaluate(function () { return caughtSoFar; })).toBe(1);
    await playUntil(page, function () { return !catchShow; }, 5000);

    await press(page.locator('.mode-btn[data-mode="tank"]'));
    expect(await page.evaluate(function () { return swimmers.length; }), 'the new fish is in the tank').toBe(before + 1);
    const box = await page.locator('#puzzle-canvas').boundingBox();
    const spot = await page.evaluate(function () {
      for (let x = 0.2; x < 0.9; x += 0.1) if (!swimmerAt(sea.w * x, sea.h * 0.3, TOUCH_REACH_PX)) return [sea.w * x, sea.h * 0.3];
    });
    await page.mouse.click(box.x + spot[0], box.y + spot[1]);
    expect(await page.evaluate(function () { return flakes.length; })).toBe(6);
    await playUntil(page, function () { return flakes.length < 5; }, 7000);
    await proof('feeding');
  });

  test('Catch It: the wrong fish gets the X, the right one is caught and a new wish comes', async ({ page, open, press, proof }) => {
    await page.evaluate(function () { localStorage.setItem('ariaFishingLadder', JSON.stringify({ rung: 2, hits: 0, misses: 0 })); });
    await drawLess(page);
    await open('fishing.html');
    await press(page.locator('.mode-btn[data-mode="catch"]'));
    await page.clock.runFor(1800);
    await expect(page.locator('#wish-words')).toHaveText(await page.evaluate(function () { return wishWords(wish); }));
    await proof('wish');
    await tapSwimmer(page, 's.look && !matchesWish(s.look, wish)');
    await playUntil(page, function () { return wish.misses === 1; }, 4000);
    await expect(page.locator('.celebration-emoji')).toHaveText('❌');
    await proof('wrong-fish');
    await page.clock.runFor(1700);
    await tapSwimmer(page, 's.look && matchesWish(s.look, wish)');
    await playUntil(page, function () { return wish.done; }, 12000);
    await proof('right-fish');
    await playUntil(page, function () { return !wish.done; }, 6000);
    expect(await page.evaluate(function () { return wish.misses; })).toBe(0);
  });
});
