const { atEverySize, drawLess, playUntil, standInVoice, expect } = require('./play');

async function openPuzzle(page, open, rung) {
  await page.evaluate(function (rung) {
    localStorage.setItem('ariaTangramLadder', JSON.stringify({ rung: rung, hits: 0, misses: 0 }));
  }, rung);
  await drawLess(page);
  await open('tangram.html');
  await page.clock.runFor(1600);
}

async function touch(page, type, id, at) {
  await page.evaluate(function (go) {
    const box = canvasEl.getBoundingClientRect();
    canvasEl.dispatchEvent(new PointerEvent(go.type, {
      pointerId: go.id, pointerType: 'touch', clientX: box.left + go.at[0], clientY: box.top + go.at[1], bubbles: true, cancelable: true
    }));
  }, { type: type, id: id, at: at });
}

async function tap(page, at) {
  await touch(page, 'pointerdown', 1, at);
  await touch(page, 'pointerup', 1, at);
  await page.clock.runFor(100);
}

async function carry(page, id, from, to) {
  await touch(page, 'pointerdown', id, from);
  await touch(page, 'pointermove', id, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
  await touch(page, 'pointermove', id, to);
  await page.clock.runFor(100);
}

function whereIs(page, i) {
  return page.evaluate(function (i) {
    const to = toPx(placeMiddle(puzzle.places[i]));
    return { from: [pieces[i].x, pieces[i].y], to: [to[0] + 12, to[1] - 9 + TOUCH_LIFT_PX] };
  }, i);
}

function tapsLeft(page, i) {
  return page.evaluate(function (i) {
    const p = pieces[i];
    return p.seat ? 0 : turnsToFit(p, puzzle.places[i], turnStep(p.piece, puzzle.level.outline));
  }, i);
}

async function dropOne(page, i) {
  const go = await whereIs(page, i);
  await carry(page, 2, go.from, go.to);
  await touch(page, 'pointerup', 2, go.to);
  await page.clock.runFor(700);
}

async function dropThenTurn(page, i) {
  await dropOne(page, i);
  for (let left = await tapsLeft(page, i); left > 0; left--) {
    await tap(page, await page.evaluate(function (i) { return [pieces[i].x, pieces[i].y]; }, i));
  }
  expect(await page.evaluate(function (i) { return !!pieces[i].seat; }, i), 'piece ' + i + ' went in').toBe(true);
}

atEverySize(function (test) {
  test('she drops a piece on its place, taps it round, and the picture wakes up', async ({ page, open, proof }) => {
    await openPuzzle(page, open, 1);
    await expect(page.locator('.mode-btn, .puzzle-btn')).toHaveCount(0);
    await proof('dealt');
    const wrong = await page.evaluate(function () {
      const i = pieces.findIndex(function (p) { return p.piece === 'L'; });
      const at = puzzle.places.map(function (place) { return placeMiddle(place); }).find(function (m, k) {
        return puzzle.places[k].piece !== 'L' && !nearestPlace(pieces[i], m, freePlaces(), PULL_REACH);
      });
      return at ? { from: [pieces[i].x, pieces[i].y], to: toPx(at) } : null;
    });
    if (wrong) {
      const to = [wrong.to[0], wrong.to[1] + 34];
      await carry(page, 2, wrong.from, to);
      await touch(page, 'pointerup', 2, to);
      await page.clock.runFor(900);
      expect(await page.evaluate(function () { return puzzle.misses; })).toBe(1);
      await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    }
    const count = await page.evaluate(function () { return pieces.length; });
    for (let i = 0; i < count; i++) {
      if (i === 2) {
        await dropOne(page, i);
        await proof('building');
      }
      if (!await page.evaluate(function (i) { return !!pieces[i].seat; }, i)) await dropThenTurn(page, i);
    }
    await page.clock.runFor(2800);
    await expect(page.locator('#picture-name')).toHaveText(await page.evaluate(function () { return puzzle.figure.name; }));
    await proof('awake');
    await playUntil(page, function () { return !alive.isOn() && !puzzle.done; }, 12000);
  });

  test('with only the whole shape to go by, she turns the pieces first', async ({ page, open, proof }) => {
    await openPuzzle(page, open, 4);
    await proof('whole-shape');
    for (let i = 0; i < 7; i++) {
      for (let left = await tapsLeft(page, i); left > 0; left--) await tap(page, (await whereIs(page, i)).from);
      await dropOne(page, i);
    }
    expect(await page.evaluate(function () { return puzzle.done; })).toBe(true);
  });

  test('tapping everything only ever turns the pieces there are, in the places they were dealt', async ({ page, open, proof }) => {
    await openPuzzle(page, open, 0);
    const look = function () {
      return page.evaluate(function () {
        return { count: pieces.length, turns: pieces.map(function (p) { return p.turn; }), tray: puzzle.tray.map(function (p) { return pieces.indexOf(p); }) };
      });
    };
    const before = await look();
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < before.count; i++) await tap(page, (await whereIs(page, i)).from);
    }
    const after = await look();
    expect(after.count).toBe(before.count);
    after.turns.forEach(function (turn, i) { expect(turn).not.toBe(before.turns[i]); });
    const homes = function () { return page.evaluate(function () { return puzzle.tray.map(function (p) { return [p.home.x, p.home.y]; }); }); };
    const inOrder = function (spots) { return spots.every(function (at, i) { return i === 0 || at[1] > spots[i - 1][1] + 1 || at[0] > spots[i - 1][0]; }); };
    expect(inOrder(await homes())).toBe(true);
    const size = page.viewportSize();
    await page.setViewportSize({ width: size.height, height: size.width });
    await page.clock.runFor(400);
    expect((await look()).tray).toEqual(before.tray);
    expect(inOrder(await homes()), 'still in the order they were dealt').toBe(true);
    await proof('turned-round');
  });

  test('a thumb resting on one piece stops nothing, and both hands can carry', { tag: '@core' }, async ({ page, open }) => {
    await openPuzzle(page, open, 0);
    const spots = [await whereIs(page, 0), await whereIs(page, 1), await whereIs(page, 2)];
    await touch(page, 'pointerdown', 7, spots[0].from);
    const turn = await page.evaluate(function () { return pieces[1].turn; });
    await tap(page, spots[1].from);
    expect(await page.evaluate(function () { return pieces[1].turn; }), 'another piece still turns').not.toBe(turn);
    await carry(page, 8, spots[1].from, spots[1].to);
    await carry(page, 9, spots[2].from, spots[2].to);
    await touch(page, 'pointerup', 8, spots[1].to);
    await touch(page, 'pointerup', 9, spots[2].to);
    await page.clock.runFor(300);
    expect(await page.evaluate(function () {
      return [1, 2].map(function (i) { return !!(pieces[i].seat || pieces[i].parked); });
    }), 'both reached the picture').toEqual([true, true]);
    await carry(page, 10, spots[0].from, spots[0].to);
    await touch(page, 'pointerup', 10, spots[0].to);
    expect(await page.evaluate(function () { return !!(pieces[0].seat || pieces[0].parked); }), 'even the piece under the thumb').toBe(true);
  });

  test('she is left to think, and a piece the wrong way round shows her how it turns', async ({ page, open, press, proof }) => {
    await standInVoice(page, 400);
    await openPuzzle(page, open, 0);
    const texts = function () { return page.evaluate(function () { return heard.texts; }); };
    const make = await page.evaluate(function () { return 'Make a ' + puzzle.figure.name + '!'; });
    const first = (await whereIs(page, 0)).from;
    await press(page.locator('#puzzle-canvas'), { position: { x: first[0], y: first[1] } });
    await page.clock.runFor(100);
    expect(await texts(), 'the first tap does not talk over what to make').toEqual([make]);
    await page.clock.runFor(1000);
    await tap(page, (await whereIs(page, 0)).from);
    expect(await texts()).toEqual([make, await page.evaluate(function () { return pieceName(pieces[0]); })]);
    await page.clock.runFor(50000);
    expect(await page.evaluate(function () { return puzzle.hinted; })).toBe(false);
    expect((await texts()).length).toBe(2);
    await page.clock.runFor(12000);
    expect(await page.evaluate(function () { return puzzle.hinted; })).toBe(true);
    await proof('hint');
    const i = await page.evaluate(function () { return pieces.findIndex(function (p) { return p.piece !== 'Q'; }); });
    if (await tapsLeft(page, i) === 0) await tap(page, (await whereIs(page, i)).from);
    await dropOne(page, i);
    expect(await page.evaluate(function (i) { return [!!pieces[i].parked, heard.texts[heard.texts.length - 1]]; }, i)).toEqual([true, 'Tap it to turn it!']);
    await proof('wrong-way-round');
    await playUntil(page, async function () { return pieces.some(function (p) { return p.seat; }); }, 30000);
  });

  test('she knocks the finished picture down, and her next tap puts it back together', async ({ page, open, proof }) => {
    await openPuzzle(page, open, 1);
    const count = await page.evaluate(function () { return pieces.length; });
    for (let i = 0; i < count; i++) {
      if (!await page.evaluate(function (i) { return !!pieces[i].seat; }, i)) await dropThenTurn(page, i);
    }
    await page.clock.runFor(2800);
    const box = await page.locator('#puzzle-canvas').boundingBox();
    const tapPicture = function () { return page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); };
    await tapPicture();
    await page.clock.runFor(1200);
    expect(await page.evaluate(function () { return alive.isApart(); }), 'the pieces fell').toBe(true);
    await proof('knocked-down');
    await tapPicture();
    await page.clock.runFor(1500);
    expect(await page.evaluate(function () { return alive.isApart(); }), 'the pieces are back').toBe(false);
    const seen = await page.evaluate(function () { return alive.box(); });
    expect(seen.left, 'its left side is on the screen').toBeGreaterThan(-20);
    expect(seen.right, 'its right side is on the screen').toBeLessThan(box.width + 20);
    await proof('put-back');
    await playUntil(page, function () { return !alive.isOn() && !puzzle.done; }, 14000);
  });
});
