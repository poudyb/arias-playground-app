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

function touchAt(page, kind, id, x, y) {
  return page.evaluate(function (touch) {
    const box = canvasEl.getBoundingClientRect();
    canvasEl.dispatchEvent(new PointerEvent('pointer' + touch.kind, {
      pointerId: touch.id, pointerType: 'touch', bubbles: true, cancelable: true, clientX: box.left + touch.x, clientY: box.top + touch.y
    }));
  }, { kind: kind, id: id, x: x, y: y });
}

function startLevel(page, rung) {
  return page.evaluate(function (rung) { localStorage.setItem('ariaFishingLadder', JSON.stringify({ rung: rung, hits: 0, misses: 0 })); }, rung);
}

atEverySize(function (test) {
  test('Free Play: a fish bites, leaps out, flips when she touches it and swims away', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('fishing.html');
    await expect(page.locator('.mode-btn')).toHaveText(['Catch It', 'Free Play']);
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    await page.clock.runFor(1200);
    await proof('pond');
    const box = await page.locator('#puzzle-canvas').boundingBox();
    const cat = await page.evaluate(function () { return { x: boat.x, y: boatPose().y - sea.unit * 0.5 }; });
    await page.mouse.click(box.x + cat.x, box.y + cat.y);
    expect(await page.evaluate(function () { return boat.hop; }), 'the cat in the boat hops when she touches it').toBeGreaterThan(0);
    await page.clock.runFor(200);
    await proof('cat');
    await tapSwimmer(page, 's.look && s.y > sea.h * 0.66');
    await playUntil(page, function () { return !!hook.fish; }, 2400);
    await proof('on-the-line');
    await playUntil(page, function () { return catchShow && catchShow.said; }, 3200);
    const spot = await page.evaluate(function () { return showSpot(); });
    await page.mouse.click(box.x + spot.x, box.y + spot.y);
    expect(await page.evaluate(function () { return catchShow.flip; })).toBeGreaterThan(0);
    await page.clock.runFor(300);
    await proof('caught');
    await playUntil(page, function () { return !catchShow; }, 2000);
    expect(await page.evaluate(function () { return swimmers.some(function (s) { return s.state === 'leave'; }); }), 'it swims away').toBe(true);
    await proof('let-go');
  });

  test('Catch It: the wrong fish gets the X, the right one is caught and a new wish comes', { tag: '@core' }, async ({ page, open, proof }) => {
    await startLevel(page, 0);
    await drawLess(page);
    await open('fishing.html');
    await page.clock.runFor(1800);
    await expect(page.locator('#wish-words')).toHaveText(await page.evaluate(function () { return wishWords(wish); }));
    await proof('wish');
    await tapSwimmer(page, 's.look && !matchesWish(s.look, wish)');
    await playUntil(page, function () { return wish.misses === 1; }, 2400);
    await expect(page.locator('.celebration-emoji')).toHaveText('❌');
    await proof('wrong-fish');
    await page.clock.runFor(1700);
    await tapSwimmer(page, 's.look && matchesWish(s.look, wish)');
    await playUntil(page, function () { return wish.done; }, 4000);
    await proof('right-fish');
    await playUntil(page, function () { return !wish.done; }, 3200);
    expect(await page.evaluate(function () { return wish.misses; })).toBe(0);
  });

  test('a touch on a fish catches it within three seconds, at any frame rate and even half off the edge', async ({ page, open }) => {
    await drawLess(page);
    await open('fishing.html');
    const waits = await page.evaluate(function () {
      const box = canvasEl.getBoundingClientRect();
      const ctx = new OffscreenCanvas(1, 1).getContext('2d');
      const waits = {};
      [20, 60, 120].forEach(function (fps) {
        ['left edge', 'right edge', 'deep'].forEach(function (place) {
          setMode('freeplay');
          board.stop();
          const s = makeSwimmer({ kind: 'long', color: 'red', pattern: 'plain', size: 'big' }, 0.95, { here: true });
          swimmers = [s];
          s.dir = s.face = place === 'left edge' ? -1 : 1;
          s.x = place === 'left edge' ? 20 : place === 'right edge' ? sea.w - 20 : sea.w / 2;
          hook.x = sea.w / 2;
          canvasEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, clientX: box.left + s.x, clientY: box.top + s.y }));
          window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
          let frames = 0;
          while (!catchShow && frames < fps * 8) {
            drawFrame(ctx, sea.w, sea.h, 1 / fps);
            frames += 1;
          }
          waits[place + ' at ' + fps] = frames / fps;
        });
      });
      return waits;
    });
    Object.keys(waits).forEach(function (when) { expect(waits[when], when).toBeLessThan(3); });
  });

  test('Catch It: a thumb resting on the glass blocks nothing and answers nothing', async ({ page, open }) => {
    await startLevel(page, 0);
    await drawLess(page);
    await open('fishing.html');
    await page.clock.runFor(1800);
    const thumb = await page.evaluate(function () {
      const wrong = swimmers.find(function (s) { return s.look && !matchesWish(s.look, wish); });
      swimmers = swimmers.filter(function (s) { return s === wrong || matchesWish(s.look, wish); });
      return { x: sea.w * 0.5, y: sea.top + (sea.floor - sea.top) * 0.6 };
    });
    await page.evaluate(function () { swimmers.forEach(function (s) { s.x = sea.w * 0.9; s.homeY = s.y = sea.top + sea.unit * 0.8; }); });
    await touchAt(page, 'down', 7, thumb.x, thumb.y);
    await page.clock.runFor(600);
    await page.evaluate(function (thumb) {
      const wrong = swimmers.find(function (s) { return !matchesWish(s.look, wish); });
      wrong.arriving = null;
      wrong.pace = 0;
      wrong.x = thumb.x;
      wrong.homeY = wrong.y = thumb.y;
    }, thumb);
    await page.clock.runFor(1500);
    expect(await page.evaluate(function () { return wish.misses; }), 'a fish that swims into a resting thumb is not an answer').toBe(0);
    const right = await page.evaluate(function () {
      const s = swimmers.find(function (s) { return matchesWish(s.look, wish); });
      return { x: Math.min(sea.w - 30, Math.max(30, s.x)), y: s.y };
    });
    await touchAt(page, 'down', 8, right.x, right.y);
    await touchAt(page, 'up', 8, right.x, right.y);
    await playUntil(page, function () { return wish.done; }, 4400);
  });

  test('Catch It: she tips the full bucket, the fish splash down to different depths, and they leap back in', { tag: '@core' }, async ({ page, open, proof }) => {
    await startLevel(page, 0);
    await drawLess(page);
    await open('fishing.html');
    await page.clock.runFor(1800);
    await page.evaluate(function () {
      bucket.fish = ['red', 'blue', 'yellow', 'green'].map(function (color) {
        return { look: { kind: 'long', color: color, pattern: 'plain', size: 'middle' }, x: 0, y: 0, turn: 0, up: false, clock: 0 };
      });
    });
    await tapSwimmer(page, 's.look && matchesWish(s.look, wish)');
    await playUntil(page, function () { return bucket.full; }, 8000);
    await proof('bucket-full');
    await page.clock.runFor(2500);
    await playUntil(page, function () { return bucket.shake > 0; }, 4000);
    await page.clock.runFor(6000);
    expect(await page.evaluate(function () { return bucket.out; }), 'ten seconds on, still hers to tip').toBe(false);
    const spot = await page.evaluate(function () {
      const box = canvasEl.getBoundingClientRect();
      const at = bucketSpot();
      return [box.left + at.x, box.top + at.y];
    });
    await page.mouse.click(spot[0], spot[1]);
    await page.clock.runFor(1300);
    expect(await page.evaluate(function () { return ripples.length; }), 'the water moves where they land').toBeGreaterThan(0);
    await proof('bucket-splash');
    await playUntil(page, function () { return bucket.fish.every(function (f) { return f.floating && f.dive === 1; }); }, 2400);
    const depths = await page.evaluate(function () { return bucket.fish.map(function (f) { return (f.y - sea.top) / (sea.floor - sea.top); }); });
    expect(Math.max.apply(null, depths) - Math.min.apply(null, depths), 'they land at different depths: ' + depths).toBeGreaterThan(0.35);
    expect(Math.min.apply(null, depths), 'every fish is under the water').toBeGreaterThan(0.05);
    expect(Math.max.apply(null, depths), 'no fish is in the sand').toBeLessThan(0.98);
    await proof('bucket-depths');
    await page.mouse.click(spot[0], spot[1]);
    await playUntil(page, function () { return bucket.fish.length === 5 && !bucket.out && bucket.fish.every(function (f) { return !f.up && !f.floating; }); }, 3000);
    await proof('bucket-back');
    await playUntil(page, function () { return !bucket.full && !wish.done; }, 24000);
  });
});
