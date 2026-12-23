const { atEverySize, drawLess, playUntil, expect } = require('./play');

async function openDots(page, open, kind, rung) {
  await page.evaluate(function (go) {
    localStorage.setItem(go.kind === 'letters' ? 'ariaDotsLettersLadder' : 'ariaDotsNumbersLadder',
      JSON.stringify({ rung: go.rung, hits: 0, misses: 0 }));
  }, { kind: kind, rung: rung });
  await drawLess(page);
  await open('dots.html');
}

// Where every dot is on the page, in order.
async function dotSpots(page) {
  return page.evaluate(function () {
    const box = canvasEl.getBoundingClientRect();
    return picture.dots.map(function (d) {
      const at = toPx(picture.points[d]);
      return [box.left + at[0], box.top + at[1]];
    });
  });
}

atEverySize(function (test) {
  test('Numbers: one long stroke joins them all, and the picture wakes up', async ({ page, open, proof }) => {
    await openDots(page, open, 'numbers', 1);
    await page.clock.runFor(1500);
    await proof('dealt');
    const spots = await dotSpots(page);
    await page.mouse.move(spots[0][0], spots[0][1]);
    await page.mouse.down();
    for (let i = 1; i < spots.length; i++) {
      await page.mouse.move(spots[i][0], spots[i][1], { steps: 3 });
      if (i === 5) {
        await page.mouse.move(spots[5][0] + 30, spots[5][1] + 30);
        await page.clock.runFor(150);
        await proof('halfway');
      }
    }
    await page.mouse.up();
    expect(await page.evaluate(function () { return [picture.at, picture.misses]; })).toEqual([10, 0]);
    await page.clock.runFor(900);
    await proof('coloring');
    await page.clock.runFor(2600);
    await expect(page.locator('#picture-name')).toHaveText(await page.evaluate(function () { return picture.figure.name; }));
    await proof('awake');
    // Then the next picture comes out by itself.
    await playUntil(page, function () { return !alive.isOn() && picture.stage === 'draw' && picture.at === 0; }, 9000);
  });

  test('ABC: tapping works too, and a wrong letter shakes without an X', async ({ page, open, press, proof }) => {
    await openDots(page, open, 'letters', 4);
    await press(page.locator('.mode-btn[data-mode="letters"]'));
    await page.clock.runFor(1800);
    const spots = await dotSpots(page);
    expect(spots.length).toBe(26);
    const tap = async function (i) {
      await page.mouse.click(spots[i][0], spots[i][1]);
      await page.clock.runFor(30);
    };
    for (let i = 0; i < 6; i++) await tap(i);
    await tap(15);
    expect(await page.evaluate(function () { return [picture.at, picture.misses]; })).toEqual([6, 1]);
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    await proof('wrong-letter');
    for (let i = 6; i < 26; i++) await tap(i);
    expect(await page.evaluate(function () { return picture.stage; })).toBe('home');
    await page.clock.runFor(3600);
    await proof('letters-awake');
  });
});
