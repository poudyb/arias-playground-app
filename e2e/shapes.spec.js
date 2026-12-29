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
    const shout = cryOut;
    cryOut = function (shouts) {
      heard.push(shouts.join(' '));
      return shout(shouts);
    };
    window.acted = [];
    huntAliveSound = function (name) { acted.push(name); };
    ['playKnock', 'playClunk', 'playBuzzer', 'playFanfare', 'playChime', 'playPluck'].forEach(function (name) {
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

async function openHunt(page, open, press, rung) {
  await page.evaluate(function (rung) {
    localStorage.setItem('ariaShapeHuntLadder', JSON.stringify({ rung: rung, hits: 0, misses: 0 }));
    localStorage.setItem('ariaPortalPlayTimer', JSON.stringify({ endsAt: Date.now() + 30 * 60 * 1000, limitMinutes: 30 }));
  }, rung);
  await open('shapes.html');
  await listen(page);
  await press(page.locator('.mode-btn[data-mode="hunt"]'));
  await page.clock.runFor(1000);
}

async function tapThing(page, hasTouch, key) {
  const at = await page.evaluate(function (key) {
    const box = document.querySelector('.hunt-thing[data-thing="' + key + '"] .hunt-thing__shape').getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const hit = document.elementFromPoint(x, y);
    return { x: x, y: y, hit: hit && hit.closest('.hunt-thing') ? hit.closest('.hunt-thing').dataset.thing : null };
  }, key);
  expect(at.hit, 'the middle of the ' + key + ' is the ' + key).toBe(key);
  await tapAt(page, hasTouch, at);
}

async function tapAt(page, hasTouch, at) {
  if (hasTouch) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
  await page.clock.runFor(50);
}

async function touchPastThumb(page, thumb, at) {
  const fingers = await page.context().newCDPSession(page);
  const resting = { id: 1, x: thumb.x, y: thumb.y };
  await fingers.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [resting] });
  await page.clock.runFor(100);
  await fingers.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [resting, { id: 2, x: at.x, y: at.y }] });
  await fingers.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.clock.runFor(100);
}

function huntAnswers(page) {
  return page.evaluate(function () {
    const shape = huntShape();
    const on = huntThingsOn(huntScene(), huntRound.rung);
    return {
      shape: shape,
      right: on.filter(function (t) { return t.shape === shape; }).map(function (t) { return t.key; }),
      wrong: on.filter(function (t) { return t.shape !== shape; }).map(function (t) { return t.key; })
    };
  });
}

function tracedAndAwake(page) {
  return page.evaluate(function () {
    return Promise.all(document.getAnimations().filter(function (animation) {
      return animation.effect && animation.effect.target && animation.effect.getTiming().iterations !== Infinity &&
        animation.effect.target.closest('.hunt-trace, .hunt-ring, .hunt-eye-pop');
    }).map(function (animation) { animation.finish(); return animation.finished; }));
  });
}

async function emptySpot(page) {
  return page.evaluate(function () {
    const box = huntStageEl.getBoundingClientRect();
    for (let y = box.top + 30; y < box.bottom - 30; y += 23) {
      for (let x = box.left + 30; x < box.right - 30; x += 23) {
        const hit = document.elementFromPoint(x, y);
        if (hit && huntStageEl.contains(hit) && !hit.closest('.hunt-thing')) return { x: x, y: y };
      }
    }
    return null;
  });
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
    expect(await page.evaluate(function () { return { misses: sortBoard.misses, played: played }; })).toEqual({ misses: 1, played: ['playKnock'] });
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    await page.clock.runFor(1200);
    expect(await page.evaluate(function () {
      const b = sortBlocks[0];
      return !b.seated && Math.hypot(b.x - b.home.x, b.y - b.home.y) < 3;
    }), 'the block went back to the tray').toBe(true);

    const count = await page.evaluate(function () { return sortBlocks.length; });
    for (let i = 0; i < count; i++) {
      await dropInOwnHole(page, i);
      if (i === 0) {
        for (let waited = 0; waited < 1000 && await page.evaluate(function () { return sortBlocks[0].sink < 0.3; }); waited += 32) await page.clock.runFor(32);
        expect(await page.evaluate(function () { return sortBlocks[0].sink; }), 'the block is partway down its hole').toBeLessThan(1);
        await proof('sort-dropping-in');
      }
      await page.clock.runFor(700);
      if (i === 0) await proof('sort-midplay');
    }
    expect(await page.evaluate(function () { return sortBlocks.every(function (b) { return b.seated; }); })).toBe(true);
    expect(await page.evaluate(function () {
      return sortBlocks.every(function (b) {
        const block = boundsOf(sortBlockOutline(b));
        const hole = boundsOf(sortHoleOutline(sortBoard.holes[b.hole]));
        return block.top > hole.top + sortUnit * 0.3 && block.top < hole.top + hole.h - sortUnit * 0.2;
      });
    }), 'each block dropped down into the box and still shows in its hole').toBe(true);
    expect(await page.evaluate(function () {
      return played.filter(function (name) { return name === 'playClunk'; }).length;
    })).toBe(count);
    expect(await page.evaluate(function () {
      return sortBlocks.every(function (b) { return heard.indexOf(b.item.say) >= 0; });
    }), 'each block says its name as it goes in').toBe(true);
    await page.clock.runFor(1500);
    await proof('sort-finished');
    expect(await page.evaluate(function () { return played.indexOf('playFanfare') >= 0 && heard.indexOf('Hooray! You did it!') >= 0; })).toBe(true);
    expect(await page.evaluate(function () { return played.indexOf('playBuzzer'); })).toBe(-1);
    expect(await page.evaluate(function () { return JSON.parse(sessionStorage.getItem('ariaShapesStats')).sortBoards; })).toBe(1);
    expect(await page.evaluate(function () { return JSON.parse(localStorage.getItem('ariaShapeSortLadder')).hits; }), 'one bump still counts as a smooth box').toBe(1);

    await playUntil(page, function () {
      return sortBlocks.every(function (b) { return b.alive && !b.seated && b.alive.eyes === 1 && Math.hypot(b.x - b.home.x, b.y - b.home.y) < 1; });
    }, 3000);
    await playUntil(page, function () { return played.filter(function (name) { return name === 'playPluck'; }).length === sortBlocks.length; }, 2000);
    await page.clock.runFor(500);
    const poked = await page.evaluate(function () {
      const b = sortBlocks[sortBlocks.length - 1];
      return { x: b.x, y: b.y, say: b.item.say };
    });
    const canvas = await page.locator('#sort-canvas').boundingBox();
    const heardBefore = await page.evaluate(function () { return heard.length; });
    await page.mouse.click(canvas.x + poked.x, canvas.y + poked.y);
    await page.clock.runFor(150);
    expect(await page.evaluate(function (from) { return heard.slice(from); }, heardBefore), 'a woken block says its name when poked').toEqual([poked.say]);
    expect(await page.evaluate(function () { return sortBlocks[sortBlocks.length - 1].alive.happy > 0; })).toBe(true);
    expect(await page.evaluate(function () { return sortAlive.lid; }), 'the box stands open while they play').toBe(1);
    await proof('sort-alive');
    await playUntil(page, function () { return sortBlocks.some(function (b) { return b.alive && b.alive.back > 0; }); }, 6000);
    await proof('sort-alive-going-back');
    await playUntil(page, function () { return sortAlive && sortAlive.gone; }, 4000);
    expect(await page.evaluate(function () { return sortBlocks.every(function (b) { return b.seated; }); }), 'every block hopped back into the box before the lid shut').toBe(true);
    expect(await page.evaluate(function () {
      return played.filter(function (name) { return name === 'playClunk'; }).length;
    }), 'the lid shuts with a clunk').toBe(count + 1);
    await proof('sort-box-shut');
    await playUntil(page, function () { return !sortBoard.done && sortBlocks.every(function (b) { return !b.seated && !b.alive && b.wait <= 0; }); }, 4000);
  });

  test('Sort: at every rung the whole box and tray fit on the screen', async ({ page, open, press }) => {
    await openSort(page, open, press, 0);
    const misfits = await page.evaluate(function () {
      const size = sortStage.size();
      const out = [];
      SORT_LEVELS.forEach(function (level, rung) {
        for (let deal = 0; deal < 6; deal++) {
          setUpSortBoard(dealSortBoard(rung, SHAPES), []);
          layoutSort(size.w, size.h);
          const reach = sortBlocks.map(function (b) { return boundsOf(sortBlockOutline(Object.assign({}, b, { x: b.home.x, y: b.home.y }))); });
          const low = Math.max.apply(null, reach.map(function (r) { return r.top + r.h; }).concat([sortTray.y + sortTray.h]));
          if (sortBox.y - sortBox.rise < 0 || low > size.h || sortBox.x < 0 || sortBox.x + sortBox.w > size.w) out.push(rung + ': ' + Math.round(low) + ' of ' + Math.round(size.h));
        }
      });
      return out;
    });
    expect(misfits).toEqual([]);
  });

  test('Sort: a hole she touches says its shape, and the wood knocks', async ({ page, open, press }) => {
    await openSort(page, open, press, 1);
    const canvas = await page.locator('#sort-canvas').boundingBox();
    const spots = await page.evaluate(function () {
      const hole = sortBoard.holes[0];
      return {
        hole: { x: hole.x, y: hole.y }, say: sortBlocks.find(function (b) { return b.hole === 0; }).item.say,
        wood: { x: sortBox.x + sortBox.w / 2, y: sortBox.bottom - 12 }
      };
    });
    await page.mouse.click(canvas.x + spots.hole.x, canvas.y + spots.hole.y);
    expect(await page.evaluate(function () { return [heard, played, sortBoard.misses]; })).toEqual([[spots.say], [], 0]);
    await page.mouse.click(canvas.x + spots.wood.x, canvas.y + spots.wood.y);
    expect(await page.evaluate(function () { return [heard.length, played, sortBoard.misses]; })).toEqual([1, ['playKnock'], 0]);
  });

  test('Sort: a thumb resting on a block does not stop her other hand', { tag: '@two-fingers' }, async ({ page, open, press, hasTouch }) => {
    if (!hasTouch) return;
    await openSort(page, open, press, 1);
    const blocks = await page.evaluate(function () {
      const box = sortCanvasEl.getBoundingClientRect();
      return sortBlocks.slice(0, 2).map(function (b) { return { x: box.left + b.x, y: box.top + b.y, say: b.item.say }; });
    });
    await touchPastThumb(page, blocks[0], blocks[1]);
    expect(await page.evaluate(function () { return heard[heard.length - 1]; })).toBe(blocks[1].say);
  });

  test('Sort: tapping a block says its name, and a quiet spell lights the right hole', async ({ page, open, press, proof }) => {
    await openSort(page, open, press, 0);
    const box = await page.locator('#sort-canvas').boundingBox();
    const block = await page.evaluate(function () { return { x: sortBlocks[0].x, y: sortBlocks[0].y, say: sortBlocks[0].item.say }; });
    await page.mouse.click(box.x + block.x, box.y + block.y);
    await page.clock.runFor(100);
    expect(await page.evaluate(function () { return heard; })).toEqual([block.say]);
    await page.clock.runFor(18000);
    expect(await page.evaluate(function () { return sortBoard.hinted; }), 'she has time to think').toBe(false);
    await page.clock.runFor(2300);
    expect(await page.evaluate(function () {
      return sortBoard.hinted && sortBoard.holes.some(function (hole) { return hole.glow > 0; });
    })).toBe(true);
    await proof('sort-hint');
  });

  test('Sort: a turned hole turns its block as it sinks, and a half-filled box comes back after a reload', { tag: '@core' }, async ({ page, open, press, proof }) => {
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

  test('Hunt: the wall does nothing, a wrong thing gets the X and buzzer, and a right one is traced and named', async ({ page, open, press, proof, hasTouch }) => {
    await openHunt(page, open, press, 0);
    const view = page.viewportSize();
    expect(await page.evaluate(function () { return huntLayout; })).toBe(view.width < view.height ? 'tall' : 'wide');
    await expect(page.locator('#view-hunt')).toBeVisible();
    await expect(page.locator('#view-freeplay')).toBeHidden();
    await expect(page.locator('#view-sort')).toBeHidden();
    await expect(page.locator('#mode-hint')).toBeHidden();
    let answers = await huntAnswers(page);
    expect(['circle', 'square', 'triangle']).toContain(answers.shape);
    expect(await page.evaluate(function () { return heard; })).toEqual([await page.evaluate(function (shape) { return huntPrompt(shape, false); }, answers.shape)]);
    await proof('hunt-asked');

    const wall = await emptySpot(page);
    expect(wall).not.toBeNull();
    await tapAt(page, hasTouch, wall);
    expect(await page.evaluate(function () { return [huntRound.misses, played.length, document.querySelectorAll('.celebration-emoji').length]; })).toEqual([0, 0, 0]);

    await tapThing(page, hasTouch, answers.wrong[0]);
    const wrongAt = await page.evaluate(function () { return Date.now(); });
    expect(await page.evaluate(function () { return played; })).toEqual(['playBuzzer']);
    await expect(page.locator('.celebration-emoji')).toHaveText('❌');
    await expect(page.locator('#hunt-stage')).toHaveClass(/choices-resting/);
    await proof('hunt-wrong');
    await page.clock.pauseAt(wrongAt + 1700);
    await expect(page.locator('#hunt-stage')).not.toHaveClass(/choices-resting/);

    const asks = await page.evaluate(function () { return huntRound.asks.length; });
    for (let ask = 0; ask < asks; ask++) {
      answers = await huntAnswers(page);
      const thing = answers.right[ask % answers.right.length];
      await tapThing(page, hasTouch, thing);
      const line = await page.evaluate(function (key) { return huntThing(key).name; }, thing);
      expect(await page.evaluate(function () { return heard[heard.length - 1]; })).toBe(line);
      expect(await page.evaluate(function () { return played[played.length - 1]; })).toBe('playChime');
      await expect(page.locator('.hunt-trace[data-trace="' + thing + '"]')).toHaveCount(1);
      await expect(page.locator('.hunt-thing--awake[data-thing="' + thing + '"] .hunt-eye')).toHaveCount(await page.evaluate(function (key) {
        return huntThing(key).face === false ? 0 : 2;
      }, thing));
      if (ask === 0) {
        await tracedAndAwake(page);
        await proof('hunt-found');
        await page.clock.runFor(700);
        const act = await page.evaluate(function (key) { return huntThing(key).act; }, thing);
        await expect(page.locator('.hunt-thing--acting[data-thing="' + thing + '"][data-act="' + act + '"]')).toHaveCount(1);
        expect(await page.evaluate(function () { return acted; }), 'a found thing wakes up with its own sound').toEqual([await page.evaluate(function (act) { return HUNT_ACTS[act].sound; }, act)]);
        await page.locator('.hunt-thing--acting').evaluate(function (el) {
          el.getAnimations({ subtree: true }).forEach(function (motion) { motion.currentTime = Math.max(motion.currentTime, 300); });
        });
        await proof('hunt-found-acting');
        await page.clock.runFor(1800);
      } else {
        await page.clock.runFor(2500);
      }
    }
    expect(await page.evaluate(function () { return played.indexOf('playFanfare') >= 0 && heard.indexOf('Hooray! You did it!') >= 0; })).toBe(true);
    expect(await page.evaluate(function () { return huntRound.woke.length; })).toBe(asks);
    await playUntil(page, function () { return document.querySelectorAll('.hunt-thing--acting').length === huntRound.woke.length; }, 800);
    await tracedAndAwake(page);
    await proof('hunt-round-done');
    const stats = await page.evaluate(function () { return JSON.parse(sessionStorage.getItem('ariaShapesStats')); });
    expect([stats.huntFinds, stats.huntStruggled.length, stats.visitedHunt]).toEqual([asks, 1, true]);
    expect(await page.evaluate(function () { return JSON.parse(localStorage.getItem('ariaShapeHuntLadder')).hits; }), 'one wrong tap still counts as a smooth round').toBe(1);
    const scene = await page.evaluate(function () { return huntRound.scene; });
    await playUntil(page, function () { return !huntRound.done; }, 6000);
    expect(await page.evaluate(function () { return huntRound.scene; })).not.toBe(scene);
  });

  test('Hunt: what she woke is hers to play with, the rings and the bunny answer her, and the next visit is somewhere new', { tag: '@core' }, async ({ page, open, press, proof, hasTouch }) => {
    await openHunt(page, open, press, 2);
    expect(await page.evaluate(function () { return huntRound.scene; })).toBe('playroom');
    const ask = await page.evaluate(function () { return heard[0]; });
    const middle = function (selector) {
      return page.evaluate(function (selector) {
        const box = document.querySelector(selector).getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height * 0.6 };
      }, selector);
    };
    await tapAt(page, hasTouch, await middle('.hunt-ring'));
    expect(await page.evaluate(function () { return heard; }), 'a ring asks again').toEqual([ask, ask]);
    await tapAt(page, hasTouch, await middle('.hunt-bunny'));
    await expect(page.locator('.hunt-bunny--hopping')).toHaveCount(1);
    expect(await page.evaluate(function () { return [acted, huntRound.misses]; })).toEqual([['squeak'], 0]);

    const first = await huntAnswers(page);
    for (const thing of first.right) await tapThing(page, hasTouch, thing);
    const word = await page.evaluate(function (key) { return huntThing(key).name; }, first.right[0]);
    await tapThing(page, hasTouch, first.right[0]);
    expect(await page.evaluate(function () { return heard[heard.length - 1]; }), 'before the next question').toBe(word);
    await page.clock.runFor(3500);
    expect(await page.evaluate(function () { return huntShape(); })).not.toBe(first.shape);
    await tapThing(page, hasTouch, first.right[0]);
    expect(await page.evaluate(function () { return heard[heard.length - 1]; })).toBe(word);
    expect(await page.evaluate(function () { return [huntRound.misses, played.indexOf('playBuzzer')]; }), 'a friend she woke is never a wrong answer').toEqual([0, -1]);
    await proof('hunt-woken-friend');

    await page.evaluate(function () { sessionStorage.clear(); });
    await page.goto('/shapes.html');
    await press(page.locator('.mode-btn[data-mode="hunt"]'));
    await page.clock.runFor(500);
    expect(await page.evaluate(function () { return huntRound.scene; })).toBe('kitchen');
  });

  test('Hunt: a thumb resting on the picture does not stop her other hand', { tag: '@two-fingers' }, async ({ page, open, press, hasTouch }) => {
    if (!hasTouch) return;
    await openHunt(page, open, press, 0);
    const answers = await huntAnswers(page);
    const at = await page.evaluate(function (key) {
      const box = document.querySelector('.hunt-thing[data-thing="' + key + '"] .hunt-thing__shape').getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    }, answers.right[0]);
    await touchPastThumb(page, await emptySpot(page), at);
    expect(await page.evaluate(function () { return huntRound.found; })).toEqual([answers.right[0]]);
  });

  test('Hunt: finding all of a shape fills a ring for each, and a half-found round comes back after a reload', async ({ page, open, press, proof, hasTouch }) => {
    await openHunt(page, open, press, 2);
    let answers = await huntAnswers(page);
    expect(await page.evaluate(function () { return heard[0]; })).toBe('Find all the ' + answers.shape + 's!');
    await expect(page.locator('.hunt-ring')).toHaveCount(answers.right.length);
    await tapThing(page, hasTouch, answers.right[0]);
    await expect(page.locator('.hunt-ring--found')).toHaveCount(1);
    await tapThing(page, hasTouch, answers.right[0]);
    expect(await page.evaluate(function () { return [huntRound.misses, played.indexOf('playBuzzer')]; }), 'a thing she already found is not a wrong tap').toEqual([0, -1]);
    await tracedAndAwake(page);
    await proof('hunt-find-all-one');

    await page.reload();
    await page.clock.runFor(1000);
    await expect(page.locator('.mode-btn[data-mode="hunt"]')).toHaveClass(/active/);
    expect(await page.evaluate(function () { return huntRound.found; })).toEqual([answers.right[0]]);
    await expect(page.locator('.hunt-ring--found')).toHaveCount(1);
    await expect(page.locator('.hunt-trace[data-trace="' + answers.right[0] + '"]')).toHaveCount(1);
    await expect(page.locator('.hunt-thing--awake[data-thing="' + answers.right[0] + '"]'), 'what she woke stays awake after a reload').toHaveCount(1);
    await listen(page);

    for (const thing of answers.right.slice(1)) {
      await tapThing(page, hasTouch, thing);
      await page.clock.runFor(300);
    }
    await expect(page.locator('.hunt-ring--found')).toHaveCount(answers.right.length);
    await tracedAndAwake(page);
    await proof('hunt-find-all-done');
    await page.clock.runFor(2200);
    answers = await huntAnswers(page);
    expect(await page.evaluate(function () { return heard[heard.length - 1]; })).toBe('Find all the ' + answers.shape + 's!');
    await expect(page.locator('.hunt-ring--found')).toHaveCount(0);
    for (const thing of answers.right) {
      await tapThing(page, hasTouch, thing);
      await page.clock.runFor(300);
    }
    await page.clock.runFor(2500);
    expect(await page.evaluate(function () { return played.indexOf('playFanfare') >= 0; })).toBe(true);
  });

  test('Hunt: a found tent opens its flap and a friend peeks out, and a found present pops its lid', async ({ page, openFromHome, press, proof, hasTouch }) => {
    const visits = [
      { scene: 'playroom', shape: 'triangle', thing: 'tent', part: '.hunt-peeker', at: 1100 },
      { scene: 'garden', shape: 'square', thing: 'present', part: '.hunt-lid', at: 400 }
    ];
    for (const visit of visits) {
      await page.goto('/index.html');
      await page.evaluate(function (visit) {
        sessionStorage.setItem('ariaShapesSession:hunt', JSON.stringify({ rung: 0, scene: visit.scene, asks: [visit.shape], at: 0, found: [], woke: [] }));
      }, visit);
      await openHunt(page, openFromHome, press, 0);
      expect(await page.evaluate(function () { return [huntRound.scene, huntShape()]; })).toEqual([visit.scene, visit.shape]);
      await tapThing(page, hasTouch, visit.thing);
      await tracedAndAwake(page);
      await playUntil(page, function () { return document.querySelector('.hunt-thing--acting') !== null; }, 2000);
      const rise = await page.evaluate(function (visit) {
        const part = document.querySelector('.hunt-thing--acting[data-thing="' + visit.thing + '"] ' + visit.part);
        const moves = part.getAnimations();
        moves.forEach(function (move) { move.pause(); move.currentTime = 0; });
        const before = part.getBoundingClientRect().top;
        moves.forEach(function (move) { move.currentTime = visit.at; });
        return before - part.getBoundingClientRect().top;
      }, visit);
      expect(rise, 'the ' + visit.part + ' rises as the ' + visit.thing + ' wakes').toBeGreaterThan(15);
      await proof('hunt-' + visit.thing + '-wakes');
    }
  });

  test('Hunt: with look-alikes in the picture, a quiet spell lights a thing of the asked shape', async ({ page, open, press, proof }) => {
    await openHunt(page, open, press, 3);
    const shapes = await page.evaluate(function () { return huntThingsOn(huntScene(), huntRound.rung).map(function (t) { return t.shape; }); });
    ['circle', 'oval', 'square', 'rectangle'].forEach(function (shape) { expect(shapes).toContain(shape); });
    await page.clock.runFor(18000);
    expect(await page.evaluate(function () { return huntRound.hinted; }), 'she has time to look').toBe(false);
    await page.clock.runFor(1400);
    expect(await page.evaluate(function () { return huntRound.hinted; })).toBe(true);
    await expect(page.locator('.hunt-glow')).toHaveCount(1);
    expect(await page.evaluate(function () {
      return huntThing(document.querySelector('.hunt-glow').closest('.hunt-thing').dataset.thing).shape === huntShape();
    })).toBe(true);
    await proof('hunt-hint');
  });
});
