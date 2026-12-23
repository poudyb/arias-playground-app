const { atEverySize, drawLess, playUntil, expect } = require('./play');

// Draws strokes of a letter with an unsteady hand. `which` picks strokes, all of
// them when left out; `place` puts the letter somewhere else on the page.
async function drawLetter(page, glyph, which, place) {
  const strokes = await page.evaluate(function (go) {
    const box = canvasEl.getBoundingClientRect();
    return sheet.glyphs[go.glyph].traces.map(function (trace, i) {
      return trace.samples.map(function (p, k) {
        const x = p[0] + Math.sin(k * 0.4 + i) * 2.5;
        const y = p[1] + Math.cos(k * 0.33 + i * 2) * 2.5;
        const at = go.place ? toPx(x * go.place.size + go.place.x, y * go.place.size + go.place.y) : toPx(x, y);
        return [box.left + at[0], box.top + at[1]];
      });
    });
  }, { glyph: glyph, place: place });
  for (let i = 0; i < strokes.length; i++) {
    if (which && !which.includes(i)) continue;
    const points = strokes[i];
    await page.mouse.move(points[0][0], points[0][1]);
    await page.mouse.down();
    for (let k = 4; k < points.length; k += 4) await page.mouse.move(points[k][0], points[k][1]);
    await page.mouse.move(points[points.length - 1][0], points[points.length - 1][1]);
    await page.mouse.up();
  }
}

atEverySize(function (test) {
  test('Letters: she traces the F, it wakes up, needs less help next time and is kept', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('write.html');
    await page.clock.runFor(3600);
    await proof('shown-how');
    expect(await page.evaluate(function () { return sheet.glyphs[0].key + !!sheet.demo; })).toBe('Ftrue');
    await press(page.locator('.marker--blue'));
    await drawLetter(page, 0, [0]);
    await page.clock.runFor(200);
    await proof('first-stroke');
    expect(await page.evaluate(function () { return sheet.stage; }), 'two strokes are still missing').toBe('write');
    await drawLetter(page, 0, [1, 2]);
    await playUntil(page, function () { return sheet.stage === 'party'; }, 2000);
    await page.clock.runFor(2400);
    await proof('awake');
    expect(await page.evaluate(function () { return JSON.parse(localStorage.getItem('ariaWritingBook')).F.step; })).toBe(1);
    await playUntil(page, function () { return sheet.stage === 'write' && sheet.glyphs[0].key === 'U'; }, 5000);

    await press(page.locator('.mode-btn[data-mode="mine"]'));
    await page.clock.runFor(1500);
    await proof('my-letters');
    const card = await page.evaluate(function () {
      const box = canvasEl.getBoundingClientRect();
      const at = mine.cards.filter(function (c) { return c.key === 'F'; })[0];
      return [box.left + at.x, box.top + at.y];
    });
    await page.mouse.click(card[0], card[1]);
    await page.clock.runFor(2300);
    await proof('my-f');
    await press(page.locator('#again-btn'));
    expect(await page.evaluate(function () { return mode + sheet.glyphs[0].key; })).toBe('lettersF');
  });

  test('An empty page: a line is not an A, so the dots come back without an X; then she writes one', async ({ page, open, proof }) => {
    await page.evaluate(function () {
      const book = {};
      'FUN'.split('').forEach(function (key, i) { book[key] = { step: 1, last: i + 2 }; });
      localStorage.setItem('ariaWritingBook', JSON.stringify(book));
    });
    await drawLess(page);
    await open('write.html');
    await page.clock.runFor(1500);
    expect(await page.evaluate(function () { return sheet.glyphs[0].key + sheet.glyphs[0].step; })).toBe('A4');
    await proof('empty');
    await drawLetter(page, 0, [0]);
    await playUntil(page, function () { return sheet.missed; }, 5000);
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    await page.clock.runFor(600);
    await proof('dots-back');
    await drawLetter(page, 0);
    await playUntil(page, function () { return sheet.stage === 'party'; }, 2000);

    await page.evaluate(function () { dealLetter('A'); });
    await page.clock.runFor(1500);
    await drawLetter(page, 0, null, { size: 0.6, x: -14, y: 30 });
    await proof('her-own-a');
    await playUntil(page, function () { return sheet.stage === 'party'; }, 2000);
    await page.clock.runFor(2000);
    await proof('all-by-herself');
    expect(await page.evaluate(function () { return book.A.own; })).toBe(true);
  });

  test('Words: her name comes first', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('write.html');
    await press(page.locator('.mode-btn[data-mode="words"]'));
    await press(page.locator('.marker--rainbow'));
    await page.clock.runFor(1200);
    await drawLetter(page, 0);
    await drawLetter(page, 1);
    await page.clock.runFor(500);
    await proof('halfway');
    await drawLetter(page, 2);
    await drawLetter(page, 3);
    await playUntil(page, function () { return sheet.stage === 'party'; }, 2000);
    await page.clock.runFor(2400);
    await proof('name');
    expect(await page.evaluate(function () { return sheet.word.word; })).toBe('aria');
  });
});
