const { atEverySize, drawLess, playUntil, expect } = require('./play');

// Draws strokes of a letter with an unsteady hand. `which` picks strokes, all of
// them when left out.
async function drawLetter(page, glyph, which) {
  const strokes = await page.evaluate(function (g) {
    const box = canvasEl.getBoundingClientRect();
    return sheet.glyphs[g].traces.map(function (trace, i) {
      return trace.samples.map(function (p, k) {
        const at = toPx(p[0] + Math.sin(k * 0.4 + i) * 2.5, p[1] + Math.cos(k * 0.33 + i * 2) * 2.5);
        return [box.left + at[0], box.top + at[1]];
      });
    });
  }, glyph);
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

// How much of the letter's middle line can be seen on the paper, 0 to 1. The
// hollow letters are seen by their walls instead.
function letterSeen() {
  const ctx = canvasEl.getContext('2d');
  const k = canvasEl.width / board.size().w;
  const inkedAt = function (x, y) {
    const at = toPx(x, y);
    const c = ctx.getImageData(Math.round(at[0] * k), Math.round(at[1] * k), 1, 1).data;
    return c[0] < 245 || c[1] < 245 || c[2] < 245;
  };
  let seen = 0;
  let all = 0;
  sheet.glyphs[0].traces.forEach(function (trace) {
    trace.samples.forEach(function (p) {
      all += 1;
      for (let a = -16; a <= 16; a += 1) if (inkedAt(p[0] + a, p[1]) || inkedAt(p[0], p[1] + a)) { seen += 1; return; }
    });
  });
  return seen / all;
}

atEverySize(function (test) {
  test('Letters: she traces the F, it wakes up and needs less help next time', async ({ page, open, press, proof }) => {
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
  });

  test('The letter is on the page at every step, and scribbling never hides it', async ({ page, open, proof }) => {
    // Saved by an older version, which had more steps and a page of her letters.
    await page.evaluate(function () {
      const book = {};
      'FUN'.split('').forEach(function (key, i) { book[key] = { step: i, last: i + 2 }; });
      book.A = { step: 4, last: 1 };
      localStorage.setItem('ariaWritingBook', JSON.stringify(book));
      sessionStorage.setItem('ariaWritingSession', JSON.stringify({ mode: 'mine' }));
    });
    await drawLess(page);
    await open('write.html');
    const steps = [];
    for (let i = 0; i < 4; i++) {
      await page.clock.runFor(1500);
      const step = await page.evaluate(function () { sheet.demo = null; return sheet.glyphs[0].key + sheet.glyphs[0].help.key; });
      steps.push(step);
      await page.clock.runFor(100);
      expect(await page.evaluate(letterSeen), step).toBeGreaterThan(0.95);
      await proof(step);

      const box = await page.locator('#puzzle-canvas').boundingBox();
      await page.mouse.move(box.x + 30, box.y + 60);
      await page.mouse.down();
      for (let k = 1; k <= 6; k++) await page.mouse.move(box.x + (k % 2 ? box.width - 30 : 30), box.y + 60 + k * (box.height * 0.07));
      await page.mouse.up();
      await page.clock.runFor(1300);
      expect(await page.evaluate(function () { return sheet.stage; }), step).toBe('write');
      expect(await page.evaluate(letterSeen), step + ' after a scribble').toBeGreaterThan(0.95);
      await proof(step + '-scribbled');

      await drawLetter(page, 0);
      await playUntil(page, function () { return sheet.stage === 'party'; }, 2000);
      await page.clock.runFor(2000);
      await proof(step + '-awake');
      await playUntil(page, function () { return sheet.stage === 'write'; }, 5000);
    }
    expect(steps).toEqual(['Apale', 'Fwide', 'Unarrow', 'Ndashes']);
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
