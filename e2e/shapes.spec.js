const { atEverySize, drawLess, playUntil, expect } = require('./play');

async function openSort(page, open, press, rung) {
  await page.evaluate(function (rung) {
    localStorage.setItem('ariaShapeSortLadder', JSON.stringify({ rung: rung, hits: 0, misses: 0 }));
    localStorage.setItem('ariaPortalPlayTimer', JSON.stringify({ endsAt: Date.now() + 30 * 60 * 1000, limitMinutes: 30 }));
  }, rung);
  await drawLess(page);
  await open('shapes.html');
  await press(page.locator('.mode-btn[data-mode="sort"]'));
  await page.clock.runFor(1600);
  await listen(page);
}

async function listen(page) {
  await page.evaluate(function () {
    window.heard = [];
    window.played = [];
    const say = window.speakText;
    window.speakText = function (text, options) {
      heard.push(text);
      return say(text, options);
    };
    ['playBump', 'playClunk', 'playBuzzer', 'playFanfare'].forEach(function (name) {
      const sound = audio[name];
      audio[name] = function () {
        played.push(name);
        return sound.apply(audio, arguments);
      };
    });
  });
}

async function dragBlock(page, i, to) {
  const from = await page.evaluate(function (i) { return { x: sortBlocks[i].x, y: sortBlocks[i].y }; }, i);
  const box = await page.locator('#sort-canvas').boundingBox();
  await page.mouse.move(box.x + from.x, box.y + from.y);
  await page.mouse.down();
  await page.mouse.move(box.x + (from.x + to.x) / 2, box.y + (from.y + to.y) / 2);
  await page.mouse.move(box.x + to.x, box.y + to.y);
  await page.clock.runFor(100);
  await page.mouse.up();
}

async function dropInOwnHole(page, i) {
  const to = await page.evaluate(function (i) {
    const hole = sortBoard.holes[sortBlocks[i].hole];
    return { x: hole.x + sortUnit * 0.4, y: hole.y - sortUnit * 0.3 };
  }, i);
  await dragBlock(page, i, to);
}

atEverySize(function (test) {
  test('Sort: a block tried in the wrong hole bumps back with no X, then every block clunks in', async ({ page, open, press, proof }) => {
    await openSort(page, open, press, 1);
    await proof('sort-dealt');
    expect(await page.evaluate(function () {
      return sortBoard.holes.map(function (hole) { return hole.kind; }).sort();
    })).toEqual(['circle', 'square', 'triangle']);
    expect(await page.evaluate(function () {
      return sortBlocks.every(function (block) { return Math.abs(block.home.x - sortBoard.holes[block.hole].x) >= sortUnit * 0.6; });
    }), 'no block waits right under its own hole').toBe(true);
    await expect(page.locator('#view-freeplay')).toBeHidden();
    await expect(page.locator('#mode-hint')).toBeHidden();

    const wrong = await page.evaluate(function () {
      const hole = sortBoard.holes.find(function (h, i) { return i !== sortBlocks[0].hole; });
      return { x: hole.x, y: hole.y };
    });
    await dragBlock(page, 0, wrong);
    await page.clock.runFor(150);
    await proof('sort-bump');
    expect(await page.evaluate(function () { return { misses: sortBoard.misses, played: played }; })).toEqual({ misses: 1, played: ['playBump'] });
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    await page.clock.runFor(1200);
    expect(await page.evaluate(function () {
      const b = sortBlocks[0];
      return !b.seated && Math.hypot(b.x - b.home.x, b.y - b.home.y) < 3;
    }), 'the block went back to the tray').toBe(true);

    const count = await page.evaluate(function () { return sortBlocks.length; });
    for (let i = 0; i < count; i++) {
      await dropInOwnHole(page, i);
      await page.clock.runFor(700);
      if (i === 0) await proof('sort-midplay');
    }
    expect(await page.evaluate(function () { return sortBlocks.every(function (b) { return b.seated; }); })).toBe(true);
    expect(await page.evaluate(function () {
      return played.filter(function (name) { return name === 'playClunk'; }).length;
    })).toBe(count);
    expect(await page.evaluate(function () {
      return sortBlocks.every(function (b) { return heard.indexOf(b.item.say) >= 0; });
    }), 'each block says its name as it goes in').toBe(true);
    await page.clock.runFor(1500);
    await proof('sort-finished');
    expect(await page.evaluate(function () { return played.indexOf('playFanfare') >= 0 && heard.indexOf('You put them all in!') >= 0; })).toBe(true);
    expect(await page.evaluate(function () { return played.indexOf('playBuzzer'); })).toBe(-1);
    expect(await page.evaluate(function () { return JSON.parse(sessionStorage.getItem('ariaShapesStats')).sortBoards; })).toBe(1);
    expect(await page.evaluate(function () { return JSON.parse(localStorage.getItem('ariaShapeSortLadder')).hits; }), 'one bump still counts as a smooth box').toBe(1);
    await playUntil(page, function () { return !sortBoard.done && sortBlocks.every(function (b) { return !b.seated && b.wait <= 0; }); }, 6000);
  });

  test('Sort: tapping a block says its name, and a quiet spell lights the right hole', async ({ page, open, press, proof }) => {
    await openSort(page, open, press, 0);
    const box = await page.locator('#sort-canvas').boundingBox();
    const block = await page.evaluate(function () { return { x: sortBlocks[0].x, y: sortBlocks[0].y, say: sortBlocks[0].item.say }; });
    await page.mouse.click(box.x + block.x, box.y + block.y);
    await page.clock.runFor(100);
    expect(await page.evaluate(function () { return heard; })).toEqual([block.say]);
    await page.clock.runFor(9500);
    expect(await page.evaluate(function () {
      return sortBoard.hinted && sortBoard.holes.some(function (hole) { return hole.glow > 0; });
    })).toBe(true);
    await proof('sort-hint');
  });

  test('Sort: a turned hole turns its block as it sinks, and a half-filled box comes back after a reload', async ({ page, open, press, proof }) => {
    await openSort(page, open, press, 4);
    const turned = await page.evaluate(function () {
      return sortBlocks.findIndex(function (b) { return sortBoard.holes[b.hole].turn !== 0; });
    });
    await dropInOwnHole(page, turned);
    await page.clock.runFor(800);
    expect(await page.evaluate(function (i) {
      const b = sortBlocks[i];
      return b.seated && b.angle === fitTurn(b.kind, sortBoard.holes[b.hole].turn) && b.angle !== 0;
    }, turned)).toBe(true);
    await proof('sort-turned');
    const before = await page.evaluate(function () {
      return sortBoard.holes.map(function (hole) { return hole.key + ':' + hole.turn + ':' + hole.filled; });
    });
    await page.reload();
    await page.clock.runFor(800);
    await expect(page.locator('.mode-btn[data-mode="sort"]')).toHaveClass(/active/);
    expect(await page.evaluate(function () {
      return sortBoard.holes.map(function (hole) { return hole.key + ':' + hole.turn + ':' + hole.filled; });
    })).toEqual(before);
    await proof('sort-reloaded');
  });
});
