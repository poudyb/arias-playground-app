const { atEverySize, drawLess, playUntil, expect } = require('./play');

async function openPuzzle(page, open, press, rung) {
  await page.evaluate(function (rung) {
    localStorage.setItem('ariaTangramLadder', JSON.stringify({ rung: rung, hits: 0, misses: 0 }));
  }, rung);
  await drawLess(page);
  await open('tangram.html');
  await press(page.locator('.mode-btn[data-mode="puzzle"]'));
  await page.clock.runFor(1600);
}

async function drag(page, from, to) {
  const box = await page.locator('#puzzle-canvas').boundingBox();
  await page.mouse.move(box.x + from[0], box.y + from[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + (from[0] + to[0]) / 2, box.y + (from[1] + to[1]) / 2);
  await page.mouse.move(box.x + to[0], box.y + to[1]);
  await page.clock.runFor(100);
}

// Puts one piece where the solution has it, tapping it round first, let go a
// little off the mark the way she would.
async function placeOne(page, i) {
  const go = await page.evaluate(function (i) {
    const p = pieces[i];
    const to = toPx(placeMiddle(puzzle.places[i]));
    return { from: [p.x, p.y], to: [to[0] + 12, to[1] - 9], turns: turnsToFit(p, puzzle.places[i]) };
  }, i);
  const box = await page.locator('#puzzle-canvas').boundingBox();
  for (let n = 0; n < go.turns; n++) {
    await page.mouse.click(box.x + go.from[0], box.y + go.from[1]);
    await page.clock.runFor(60);
  }
  await drag(page, go.from, go.to);
  await page.mouse.up();
  await page.clock.runFor(120);
}

atEverySize(function (test) {
  test('Puzzles: the pieces pull in, and the picture wakes up and says what it is', async ({ page, open, press, proof }) => {
    await openPuzzle(page, open, press, 1);
    await proof('dealt');
    const count = await page.evaluate(function () { return pieces.length; });
    // Dropped where it doesn't go, a piece just comes back: no X.
    const wrong = await page.evaluate(function () {
      const p = pieces.find(function (q) { return q.piece === 'S'; });
      const to = toPx(placeMiddle(puzzle.places.find(function (place) { return place.piece === 'L'; })));
      return { i: pieces.indexOf(p), from: [p.x, p.y], to: to };
    });
    const pulled = await page.evaluate(function (wrong) {
      return !!nearestPlace(pieces[wrong.i], toUnits(wrong.to[0], wrong.to[1]), freePlaces(), PULL_REACH);
    }, wrong);
    if (!pulled) {
      await drag(page, wrong.from, wrong.to);
      await page.mouse.up();
      await page.clock.runFor(900);
      expect(await page.evaluate(function () { return puzzle.misses; })).toBe(1);
      await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    }
    for (let i = 0; i < count; i++) {
      await placeOne(page, i);
      if (i === 2) await proof('building');
    }
    await page.clock.runFor(2800);
    await expect(page.locator('#picture-name')).toHaveText(await page.evaluate(function () { return puzzle.figure.name; }));
    await proof('awake');
    // Then the next puzzle comes out by itself.
    await playUntil(page, function () { return !alive.isOn() && !puzzle.done; }, 9000);
  });

  test('Puzzles: with only the whole shape to go by, she turns the pieces to fit', async ({ page, open, press, proof }) => {
    await openPuzzle(page, open, press, 4);
    await proof('whole-shape');
    for (let i = 0; i < 7; i++) await placeOne(page, i);
    expect(await page.evaluate(function () { return puzzle.done; })).toBe(true);
    await page.clock.runFor(2600);
    await proof('whole-shape-awake');
  });

  test('Free Play: what she builds gets a face and walks off', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('tangram.html');
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    await page.clock.runFor(400);
    await expect(page.locator('#wake-btn')).toBeDisabled();
    const at = await page.evaluate(function () {
      return { stock: freeStock.map(function (p) { return [p.x, p.y]; }), x: view.x, y: view.y, u: view.u };
    });
    for (const [i, dx, dy] of [[0, 0, 0], [3, 0, -1.3], [2, -1.6, 0.5], [4, 1.7, 0.6]]) {
      await drag(page, at.stock[i], [at.x + dx * at.u, at.y + dy * at.u]);
      await page.mouse.up();
      await page.clock.runFor(200);
    }
    await proof('built');
    const clear = await page.locator('#clear-btn').boundingBox();
    const table = await page.locator('#puzzle-canvas').boundingBox();
    const covered = await page.evaluate(function (at) {
      return at[0] > tray.x && at[1] > tray.y && at[0] < tray.x + tray.w && at[1] < tray.y + tray.h;
    }, [clear.x + clear.width / 2 - table.x, clear.y + clear.height - table.y]);
    expect(covered, 'the buttons are on top of the tray').toBe(false);
    await press(page.locator('#wake-btn'));
    await page.clock.runFor(2400);
    await proof('woken');
    await playUntil(page, function () { return !isShowing(); }, 9000);
    expect(await page.evaluate(function () { return pieces.length; }), 'it is still on the table').toBe(4);
    await press(page.locator('#clear-btn'));
    expect(await page.evaluate(function () { return pieces.length; })).toBe(0);
  });
});
