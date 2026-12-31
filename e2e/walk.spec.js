const { SIZES, test, standInVoice, expect } = require('./play');
const { SCREENS, spillsOn } = require('./shape');

test.use(SIZES['ipad-landscape']);

const TWO_ANIMALS = 6;
const WITH_THINGS = 7;
const LADDERS = 8;
const LEDGES = 9;
const DROPS = 10;

async function dealLevel({ page, open, press }, level) {
  await standInVoice(page, 400);
  await page.addInitScript(function () { localStorage.setItem('ariaWalkAvatar', 'girl'); });
  await open('walk.html');
  await press(arrow(page, 'right'));
  await page.evaluate(function (rung) {
    ladder.getRung = function () { return rung; };
    dealWalkBoard(false);
  }, level);
  await page.clock.runFor(2500);
}

function arrow(page, action) { return page.locator('.walk-btn[data-action="' + action + '"]'); }

async function walkToTheNamedOne(page, press) {
  for (let presses = 0; presses < 12; presses += 1) {
    const action = await page.evaluate(function () { return atWalkGoal(board, state) ? null : walkPlan(board, state).firstAction; });
    if (!action) return;
    await press(arrow(page, action));
    await page.clock.runFor(850);
  }
}

test('Two animals: the voice says which, the other one never wins, and the named one does', { tag: '@core' }, async ({ page, open, press, proof }) => {
  await dealLevel({ page, open, press }, TWO_ANIMALS);
  const named = await page.evaluate(function () { return friend.key; });
  expect(await page.evaluate(function () { return other.key; })).not.toBe(named);
  await expect(page.locator('.walk-piece--friend')).toHaveCount(2);
  expect(await page.evaluate(function () {
    return Array.from(document.querySelectorAll('.walk-piece')).filter(function (piece) {
      const at = (Number(piece.style.getPropertyValue('--at')) + 0.5) * rowEl.clientWidth / board.things.length;
      return piece.getAnimations().length || Math.abs(piece.offsetLeft - at) > 2;
    }).length;
  }), 'everyone is dealt standing on a stone, not sliding in').toBe(0);
  expect(await page.evaluate(function () { return window.heard.finished; })).toContain('Walk to the ' + named + '!');
  await proof('two-animals');

  const away = await page.evaluate(function () { return board.other < state.pos ? 'left' : 'right'; });
  const asked = await page.evaluate(function () { return window.heard.asked; });
  for (let presses = 0; presses < 5; presses += 1) {
    await press(arrow(page, away));
    await page.clock.runFor(700);
  }
  expect(await page.evaluate(function () { return Math.abs(state.pos - board.other); }), 'she stops beside the other animal').toBe(1);
  expect(await page.evaluate(function () { return window.heard.texts.slice(-1)[0]; })).toBe('Walk to the ' + named + '!');
  expect(await page.evaluate(function () { return window.heard.asked; })).toBeGreaterThan(asked);
  await proof('the-other-one');

  await walkToTheNamedOne(page, press);
  expect(await page.evaluate(function () { return atWalkGoal(board, state); }), 'she reached the one it named').toBe(true);
});

test('Two animals: a log or a rock on the way is jumped and the named one is reached', async ({ page, open, press, proof }) => {
  await dealLevel({ page, open, press }, WITH_THINGS);
  await proof('with-a-thing');
  await walkToTheNamedOne(page, press);
  expect(await page.evaluate(function () { return atWalkGoal(board, state); })).toBe(true);
});

test('Two animals: touching the other animal answers with the name to walk to', async ({ page, open, press }) => {
  await dealLevel({ page, open, press }, TWO_ANIMALS);
  const asked = await page.evaluate(function () { return window.heard.asked; });
  await press(page.locator('.walk-piece--friend').first());
  await page.clock.runFor(600);
  expect(await page.evaluate(function () { return window.heard.asked; })).toBeGreaterThan(asked);
  expect(await page.evaluate(function () { return window.heard.texts.slice(-1)[0] === 'Walk to the ' + friend.key + '!'; })).toBe(true);
});

async function dealBoard(page, level, key) {
  await page.evaluate(function (wanted) {
    const build = buildWalkBoard;
    buildWalkBoard = function () {
      for (let at = 0; at < 1; at += 0.01) {
        const made = build(wanted.level, function () { return at; }, wanted.after);
        if (made.key === wanted.key) return made;
      }
      throw new Error('No board ' + wanted.key);
    };
    dealWalkBoard(false);
    buildWalkBoard = build;
  }, { level: level, key: key, after: key.replace(/[0-9]/, key.includes('0') ? '1' : '0') });
  await page.clock.runFor(1200);
}

function where(page) {
  return page.evaluate(function () { return [state.pos, state.level, state.brink].join(); });
}

async function feetOffFloor(page) {
  return page.evaluate(function () {
    youEl.getAnimations().forEach(function (motion) { motion.finish(); });
    const row = rowEl.getBoundingClientRect();
    const you = youEl.getBoundingClientRect();
    const feet = you.bottom - parseFloat(getComputedStyle(youEl).getPropertyValue('--feet')) * you.height;
    return Math.abs(row.bottom - state.level * parseFloat(rowEl.style.getPropertyValue('--rise')) - feet);
  });
}

test('Ladders: she finds the ladder, climbs it and reaches the friend', { tag: '@core' }, async ({ page, open, press, proof }) => {
  await dealLevel({ page, open, press }, LADDERS);
  await dealBoard(page, LADDERS, 'ladders1right');
  await proof('ladders');
  await press(arrow(page, 'jump'));
  await page.clock.runFor(850);
  expect(await where(page), 'a jump away from the ladder goes nowhere').toBe('3,0,false');
  await walkToTheNamedOne(page, press);
  expect(await page.evaluate(function () { return atWalkGoal(board, state); })).toBe(true);
  expect(await feetOffFloor(page), 'she stands on the ledge').toBeLessThan(3);
  await proof('ladders-there');
});

test('Ledges: the edge stops her, up leaps on, and the same way again drops her', { tag: '@core' }, async ({ page, open, press, proof }) => {
  await dealLevel({ page, open, press }, LEDGES);
  await dealBoard(page, LEDGES, 'ledges1left');
  const go = async function (action, ms) { await press(arrow(page, action)); await page.clock.runFor(ms); };
  await go('right', 100);
  await go('jump', 1500);
  expect(await where(page), 'a quick right then up is both').toBe('4,1,false');
  await go('left', 100);
  await go('left', 1000);
  expect(await where(page), 'tapping twice quickly still stops at the edge').toBe('4,1,true');
  await proof('ledges-edge');
  await go('jump', 850);
  expect(await where(page)).toBe('3,2,false');
  expect(await feetOffFloor(page)).toBeLessThan(3);
  await go('right', 700);
  await go('right', 850);
  expect(await where(page), 'the same way again drops her').toBe('4,1,false');
  await walkToTheNamedOne(page, press);
  expect(await page.evaluate(function () { return atWalkGoal(board, state); })).toBe(true);
  await proof('ledges-there');
});

test('Drop down: stepping off on purpose is the way to the friend', async ({ page, open, press, proof }) => {
  await dealLevel({ page, open, press }, DROPS);
  for (const key of ['drops0right', 'drops1left', 'drops2right']) {
    await dealBoard(page, DROPS, key);
    await proof(key);
    await walkToTheNamedOne(page, press);
    expect(await page.evaluate(function () { return atWalkGoal(board, state); }), key).toBe(true);
  }
});

test('A press while she is still moving is played next, and none is left over for the next board', async ({ page, open, press }) => {
  await dealLevel({ page, open, press }, 0);
  const from = await page.evaluate(function () { return state.pos; });
  await press(arrow(page, 'right'));
  await page.clock.runFor(100);
  await press(arrow(page, 'right'));
  await page.clock.runFor(900);
  expect(await page.evaluate(function () { return state.pos; })).toBe(from + 2);
  await walkToTheNamedOne(page, press);
  await press(arrow(page, 'right'));
  await page.clock.runFor(4000);
  expect(await page.evaluate(function () { return state.pos === board.start && !locked; })).toBe(true);
});

test('Ladders, ledges and drops: nobody stands behind a button, on any board or screen', async ({ page, open, press }) => {
  test.setTimeout(60000);
  await dealLevel({ page, open, press }, LADDERS);
  const boards = await page.evaluate(function (levels) {
    return levels.flatMap(function (level) { return walkOptions(level).map(function (option) { return { level: level, key: option.key }; }); });
  }, [LADDERS, LEDGES, DROPS]);
  expect(boards).toHaveLength(18);
  const found = [];
  for (const [screen, size] of Object.entries(SCREENS)) {
    await page.setViewportSize({ width: size[0], height: size[1] });
    for (const { level, key } of boards) {
      await page.evaluate(function (wanted) {
        const option = walkOptions(wanted.level).find(function (made) { return made.key === wanted.key; });
        board = Object.assign({}, option.board, { key: option.key, startFacing: option.side, side: option.side, buttons: WALK_ACTIONS });
        other = null;
        state = walkStartState(board);
        renderBoard();
      }, { level: level, key: key });
      found.push(...await spillsOn({ [screen]: size }, page, key));
    }
  }
  expect(found).toEqual([]);
});
