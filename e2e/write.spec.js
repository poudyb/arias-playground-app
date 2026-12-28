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
      }).filter(function (_, k) { return k % 4 === 0 || k === trace.samples.length - 1; });
    });
  }, glyph);
  for (let i = 0; i < strokes.length; i++) if (!which || which.includes(i)) await stroke(page, strokes[i]);
}

function stroke(page, points) {
  return page.evaluate(function (points) {
    const finger = function (kind, at) {
      document.elementFromPoint(at[0], at[1]).dispatchEvent(new PointerEvent(kind, { pointerId: 31, pointerType: 'touch', clientX: at[0], clientY: at[1], bubbles: true, cancelable: true }));
    };
    finger('pointerdown', points[0]);
    for (const at of points.slice(1)) finger('pointermove', at);
    finger('pointerup', points[points.length - 1]);
  }, points);
}

async function scribble(page) {
  const box = await page.locator('#puzzle-canvas').boundingBox();
  const tray = await page.locator('#marker-bar').boundingBox();
  const top = box.y + 46;
  const height = tray.y - top - 20;
  const across = Array.from({ length: 17 }, function (_, i) { return [box.x + (i % 2 ? box.width - 20 : 20), top + i * height / 16]; });
  await stroke(page, across);
  await page.clock.runFor(1300);
  expect(await page.evaluate(function () { return [sheet.stage, sheet.taken]; })).toEqual(['write', 0]);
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
  test('Letters: she traces the F, it wakes up and needs less help next time', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('write.html');
    await page.clock.runFor(1200);
    await proof('start-here');
    const [junction, tip] = await page.evaluate(function () {
      const ctx = canvasEl.getContext('2d');
      const scale = canvasEl.width / board.size().w;
      const bar = sheet.glyphs[0].traces[2];
      return [bar.pips[0], bar.pips[bar.pips.length - 1]].map(function (index) {
        const at = toPx(...bar.samples[index]);
        return Array.from(ctx.getImageData(Math.round(at[0] * scale), Math.round(at[1] * scale), 1, 1).data);
      });
    });
    expect(junction, 'a waiting star stays out of the lit stroke').not.toEqual(tip);
    await page.clock.runFor(2400);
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

  test('A full page of scribbling neither finishes nor hides a letter at any step', async ({ page, open, proof }) => {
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

      await scribble(page);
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

  test('She can wobble off the road and carry on, but has to go back for a piece she skipped', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('write.html');
    await press(page.locator('.marker--purple'));
    const [top, middle, outside, beside, bottom] = await page.evaluate(function () {
      const box = canvasEl.getBoundingClientRect();
      return [[0, 0], [0, 30], [-32, 40], [-32, 95], [0, 100]].map(function (p) {
        const at = toPx(p[0], p[1]);
        return [box.left + at[0], box.top + at[1]];
      });
    });
    await page.mouse.move(...top);
    await page.mouse.down();
    await page.mouse.move(...middle);
    await page.mouse.move(...outside);
    await page.mouse.move(...beside);
    await page.mouse.move(...bottom);
    await page.mouse.up();
    await page.clock.runFor(1100);
    await proof('pick-up-here');
    expect(await page.evaluate(function () { return sheet.glyphs[0].traces[0].done; })).toBe(false);
    await page.mouse.move(...middle);
    await page.mouse.down();
    await page.mouse.move(middle[0], (middle[1] + bottom[1]) / 2);
    await page.mouse.move(outside[0], (middle[1] + bottom[1]) / 2 + 10);
    await page.mouse.move(...bottom);
    await page.mouse.up();
    expect(await page.evaluate(function () { return sheet.glyphs[0].traces[0].done; }), 'a wobble costs her nothing').toBe(true);
    await drawLetter(page, 0, [1, 2]);
    await playUntil(page, function () { return sheet.stage === 'party'; }, 2000);
  });

  test('Resting fingers do not stop her drawing, a finger already down when the page turns draws, and no hint cuts in while she works', async ({ page, open, proof }) => {
    await drawLess(page);
    await open('write.html');
    const touch = function (type, id, units) {
      return page.evaluate(function ([kind, pointerId, p]) {
        const box = canvasEl.getBoundingClientRect();
        const at = toPx(p[0], p[1]);
        canvasEl.dispatchEvent(new PointerEvent(kind, { pointerId: pointerId, pointerType: 'touch', clientX: box.left + at[0], clientY: box.top + at[1], bubbles: true, cancelable: true }));
      }, [type, id, units]);
    };
    await page.clock.runFor(1200);
    for (let id = 11; id <= 13; id++) await touch('pointerdown', id, [-60 + id, 60]);
    await page.clock.runFor(50);
    await touch('pointerdown', 20, [0, 0]);
    for (let y = 10; y <= 100; y += 10) await touch('pointermove', 20, [0, y]);
    await touch('pointerup', 20, [0, 100]);
    expect(await page.evaluate(function () { return sheet.glyphs[0].traces[0].done; }), 'three resting fingers').toBe(true);
    for (let id = 11; id <= 13; id++) await touch('pointerup', id, [-60 + id, 60]);

    await playUntil(page, function () { return !!sheet.demo; }, 16000);
    await proof('hint');
    await touch('pointerdown', 21, [0, 0]);
    await touch('pointerup', 21, [0, 0]);
    await page.clock.runFor(9000);
    expect(await page.evaluate(function () { return !!sheet.demo; }), 'she gets her thinking time back after each touch').toBe(false);

    await page.evaluate(function () { turnPage(); dealLetter(); });
    await touch('pointerdown', 22, [0, 0]);
    expect(await page.evaluate(function () { return !!flip && !isDrawing(); })).toBe(true);
    await page.clock.runFor(1000);
    await touch('pointermove', 22, [0, 4]);
    expect(await page.evaluate(function () { return isDrawing(); }), 'the finger that came down early draws').toBe(true);
    await touch('pointerup', 22, [0, 4]);
  });

  test('Words: the sponge cleans the letter she is on and leaves the finished ones awake', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('write.html');
    await press(page.locator('.mode-btn[data-mode="words"]'));
    await page.clock.runFor(1200);
    await drawLetter(page, 0);
    await drawLetter(page, 1, [0]);
    await page.clock.runFor(900);
    await press(page.locator('#wipe-btn'));
    await page.clock.runFor(700);
    await proof('wiped');
    expect(await page.evaluate(function () {
      return [sheet.glyphs[0].done, sheet.glyphs[1].traces.some(function (trace) { return trace.done; }), sheet.ink.length > 0];
    })).toEqual([true, false, true]);
  });

  test('Words: she has to trace her name, too', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('write.html');
    await press(page.locator('.mode-btn[data-mode="words"]'));
    await press(page.locator('.marker--rainbow'));
    await page.clock.runFor(1200);
    await scribble(page);
    await proof('name-after-scribbling');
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
