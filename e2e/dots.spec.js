const { atEverySize, drawLess, playUntil, standInVoice, expect } = require('./play');

async function openDots(page, open, kind, rung) {
  await page.evaluate(function (go) {
    localStorage.setItem(go.kind === 'letters' ? 'ariaDotsLettersLadder' : 'ariaDotsNumbersLadder',
      JSON.stringify({ rung: go.rung, hits: 0, misses: 0 }));
  }, { kind: kind, rung: rung });
  await drawLess(page);
  await open('dots.html');
}

async function spotsInOrder(page) {
  return page.evaluate(function () {
    const box = canvasEl.getBoundingClientRect();
    return picture.dots.concat(picture.dots[0]).map(function (d, step) {
      const at = spotOf(step);
      return [box.left + at[0], box.top + at[1]];
    });
  });
}

atEverySize(function (test) {
  test('Numbers: one long stroke joins them all, and the picture wakes up', async ({ page, open, proof }) => {
    await openDots(page, open, 'numbers', 1);
    await page.clock.runFor(1500);
    await proof('dealt');
    const spots = await spotsInOrder(page);
    await page.mouse.move(spots[0][0], spots[0][1]);
    await page.mouse.down();
    for (let i = 1; i < spots.length; i++) {
      await page.mouse.move(spots[i][0], spots[i][1], { steps: 3 });
      if (i === 5) {
        await page.mouse.move((spots[5][0] + spots[6][0]) / 2, (spots[5][1] + spots[6][1]) / 2);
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
    await playUntil(page, function () { return !alive.isOn() && picture.stage === 'draw' && picture.at === 0; }, 12000);
  });

  test('ABC: tapping works too, and a wrong letter shakes without an X', async ({ page, open, press, proof }) => {
    await openDots(page, open, 'letters', 4);
    await press(page.locator('.mode-btn[data-mode="letters"]'));
    await page.clock.runFor(1800);
    const spots = await spotsInOrder(page);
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
    for (let i = 6; i < 25; i++) await tap(i);
    expect(await page.evaluate(function () { return picture.stage; })).toBe('draw');
    await tap(25);
    expect(await page.evaluate(function () { return [picture.at, picture.stage]; })).toEqual([26, 'closed']);
    await page.clock.runFor(3600);
    await proof('letters-awake');
  });

  test('Numbers: the number is in the dot, so touching the number is touching the dot, and the first dot comes back as a blue fifteen', { tag: '@core' }, async ({ page, open, proof }) => {
    await openDots(page, open, 'numbers', 2);
    await page.clock.runFor(2400);
    const spots = await spotsInOrder(page);
    expect(spots.length).toBe(15);
    const r = await page.evaluate(function () { return picture.r; });
    expect(r, 'the dots are too small for her').toBeGreaterThan(24);
    await proof('dealt-to-fifteen');
    const edges = [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]];
    const tap = async function (i) {
      const [dx, dy] = edges[i % edges.length];
      await page.mouse.click(spots[i][0] + dx * r, spots[i][1] + dy * r);
      await page.clock.runFor(30);
    };
    for (let i = 0; i < 14; i++) await tap(i);
    await page.clock.runFor(130);
    await proof('turning');
    await page.clock.runFor(3000);
    await proof('fifteen');
    expect(await page.evaluate(function () { return [picture.at, picture.lines.length, picture.stage]; }), 'the picture closed without her').toEqual([14, 13, 'draw']);
    const blue = await page.evaluate(function () {
      const at = spotOf(14);
      const scale = canvasEl.width / canvasEl.getBoundingClientRect().width;
      return Array.from(canvasEl.getContext('2d').getImageData(Math.round((at[0] - picture.r * 0.72) * scale), Math.round(at[1] * scale), 1, 1).data).slice(0, 3);
    });
    expect(blue[2], 'the fifteen is not blue: ' + blue).toBeGreaterThan(blue[0] + 60);
    expect(await page.evaluate(function () { return picture.marks.map(function (mark) { return Math.round(mark.glow); }).join(''); }), 'only the dot that closes the picture glows').toBe('10000000000000');
    await tap(14);
    expect(await page.evaluate(function () { return [picture.at, picture.misses, picture.lines.length, picture.stage]; })).toEqual([15, 0, 14, 'closed']);
    await page.clock.runFor(300);
    await proof('closed');
  });

  test('Numbers: the finished picture stays for as long as she taps it, then the next one comes', async ({ page, open, proof }) => {
    await openDots(page, open, 'numbers', 1);
    await page.clock.runFor(500);
    await page.evaluate(function () {
      const heart = DOT_PICTURES.find(function (p) { return p.key === 'heart'; });
      window.nextPicture = function () { return { picture: heart, dots: dotsFor(1, 'numbers', heart), seen: [] }; };
      dealPicture();
      while (picture.at <= picture.dots.length) reachDot();
      window.finished = picture;
    });
    await page.clock.runFor(4000);
    const box = await page.locator('#puzzle-canvas').boundingBox();
    const isStillThere = function () { return page.evaluate(function () { return picture === finished && alive.isOn(); }); };
    for (let second = 0; second < 12; second++) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.clock.runFor(1000);
      expect(await isStillThere(), 'it left while she was tapping, after ' + second + ' s').toBe(true);
      if (second === 6) await proof('tapped');
    }
    await playUntil(page, function () { return picture !== finished; }, 12000);
  });

  test('Numbers: a wrong number is said to the end before the hint says which to find', async ({ page, open }) => {
    await standInVoice(page, 400);
    await openDots(page, open, 'numbers', 1);
    await page.clock.runFor(2400);
    const spots = await spotsInOrder(page);
    await page.mouse.click(spots[0][0], spots[0][1]);
    await page.clock.runFor(900);
    await page.evaluate(function () { window.heard.finished = []; });
    await page.mouse.click(spots[5][0], spots[5][1]);
    await page.clock.runFor(1600);
    expect((await page.evaluate(function () { return window.heard.finished; })).map(function (said) { return said.toLowerCase(); }))
      .toEqual(await page.evaluate(function () { return [spoken(5), 'Find ' + spoken(1) + '!'].map(function (line) { return line.toLowerCase(); }); }));
  });

  test('the page opens with every dot already in place, and the next picture deals its dots', async ({ page, open }) => {
    await openDots(page, open, 'numbers', 1);
    const isGrown = function () { return picture.age >= GROWN_SECONDS; };
    expect(await page.evaluate(isGrown)).toBe(true);
    await page.evaluate(function () { dealPicture(); });
    expect(await page.evaluate(isGrown)).toBe(false);
    const isAwake = await page.evaluate(function () {
      stopDots();
      picture = null;
      dealPicture();
      return stepBoard(0.001);
    });
    expect(isAwake, 'it fell asleep before the 1 lit up').toBe(true);
  });

  test('Numbers: the fifth and sixth pictures she gets right end on fifteen, and every one after counts through a blue fifteen', async ({ page, open }) => {
    await openDots(page, open, 'numbers', 0);
    const visit = await page.evaluate(function () {
      return Array.from({ length: 12 }, function () {
        dealPicture();
        const last = picture.dots.length + 1;
        ladders.numbers.recordRound('clean');
        return { last: last, blue: last >= 15 && dotColor(14) === FIFTEEN_BLUE };
      });
    });
    expect(visit.slice(4, 6)).toEqual([{ last: 15, blue: true }, { last: 15, blue: true }]);
    expect(visit.slice(6).filter(function (round) { return round.last < 15 || !round.blue; })).toEqual([]);
  });

  test('Numbers: a thumb resting on the screen stops nothing', { tag: '@core' }, async ({ page, open }) => {
    await openDots(page, open, 'numbers', 0);
    await page.clock.runFor(1500);
    const spots = await spotsInOrder(page);
    const touch = function (type, id, at) {
      return page.evaluate(function (go) {
        canvasEl.dispatchEvent(new PointerEvent(go.type, {
          pointerId: go.id, pointerType: 'touch', clientX: go.at[0], clientY: go.at[1], bubbles: true, cancelable: true
        }));
      }, { type: type, id: id, at: at });
    };
    const corner = await page.evaluate(function () {
      const box = canvasEl.getBoundingClientRect();
      return [box.left + 3, box.bottom - 3];
    });
    await touch('pointerdown', 7, corner);
    for (let i = 0; i < 3; i++) {
      await touch('pointerdown', 8 + i, spots[i]);
      await touch('pointerup', 8 + i, spots[i]);
    }
    expect(await page.evaluate(function () { return picture.at; })).toBe(3);
  });

  test('Numbers: no picture comes back until she has seen them all', async ({ page, open }) => {
    await openDots(page, open, 'numbers', 2);
    const names = await page.evaluate(function () {
      const count = picturesFor(2, 'numbers', DOT_PICTURES).length;
      const out = [picture.figure.key];
      while (out.length < count) {
        dealPicture();
        out.push(picture.figure.key);
      }
      return out;
    });
    expect(new Set(names).size).toBe(names.length);
  });

  test('every kind of picture finishes its act, then rests where it ended before the next one', async ({ page, open }) => {
    await openDots(page, open, 'numbers', 1);
    await page.clock.runFor(500);
    const seen = await page.evaluate(function () {
      board.stop();
      const w = canvasEl.clientWidth;
      const h = canvasEl.clientHeight;
      const figure = dotFigure(DOT_PICTURES[0], { x: 0, y: 0, w: 100, h: 100 });
      const middle = function () { const box = alive.box(); return (box.left + box.right) / 2; };
      return Object.keys(ALIVE_ACTS).map(function (act) {
        alive.start(Object.assign({}, figure, { act: act }), { x: w * 0.3, y: h * 0.2, scale: Math.min(w, h) / 200 });
        const middles = [];
        while (!alive.isOver() && middles.length < 600) {
          alive.step(1 / 30, w, h);
          middles.push(middle());
        }
        const resting = middles.slice(-55);
        const slid = Math.max.apply(null, resting) - Math.min.apply(null, resting);
        alive.stop();
        return { act: act, seconds: middles.length / 30 - 1.2, slid: slid / w };
      });
    });
    seen.forEach(function (one) {
      expect(one.seconds, one.act + ' left too soon').toBeGreaterThanOrEqual(5.9);
      expect(one.seconds, one.act + ' stayed too long').toBeLessThan(8.3);
      expect(one.slid, one.act + ' was still going when it should rest').toBeLessThan(0.02);
    });
  });

  test('a picture she taps on its way off the edge comes back in to do its trick', async ({ page, open }) => {
    await openDots(page, open, 'numbers', 1);
    await page.clock.runFor(500);
    const unseen = await page.evaluate(function () {
      board.stop();
      const w = canvasEl.clientWidth;
      const h = canvasEl.clientHeight;
      const lost = [];
      DOT_PICTURES.forEach(function (dealt) {
        const figure = dotFigure(dealt, { x: 0, y: 0, w: 100, h: 100 });
        for (let lap = 1.8; lap < 7; lap += 0.4) {
          alive.start(figure, { x: w * 0.3, y: h * 0.2, scale: Math.min(w, h) / 200 });
          const play = function (seconds) { for (let i = 0; i < seconds * 30; i++) alive.step(1 / 30, w, h); };
          play(lap);
          const seen = alive.box();
          const x = Math.max(4, Math.min(w - 4, (seen.left + seen.right) / 2));
          if (!alive.poke(x, h * 0.55) && !alive.poke(x, h * 0.75)) continue;
          play(ALIVE_TRICKS[figure.key].seconds * 0.9);
          let now = alive.box();
          while (alive.isPlayingWithHer()) {
            now = alive.box();
            play(1 / 30);
          }
          if (now.left < -10 || now.right > w + 10) lost.push(figure.key + ' at ' + lap.toFixed(1) + ': ' + Math.round(now.left) + ' to ' + Math.round(now.right));
        }
      });
      alive.stop();
      return lost;
    });
    expect(unseen).toEqual([]);
  });
});
