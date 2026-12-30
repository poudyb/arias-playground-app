const { SIZES, test, standInVoice, expect } = require('./play');

test.use(SIZES['ipad-landscape']);

const TWO_ANIMALS = 6;
const WITH_THINGS = 7;

async function dealTwo({ page, open, press }, level) {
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
    const action = await page.evaluate(function () { return state.pos === board.goal ? null : walkPlan(board, state).firstAction; });
    if (!action) return;
    await press(arrow(page, action));
    await page.clock.runFor(700);
  }
}

test('Two animals: the voice says which, the other one never wins, and the named one does', { tag: '@core' }, async ({ page, open, press, proof }) => {
  await dealTwo({ page, open, press }, TWO_ANIMALS);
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
  expect(await page.evaluate(function () { return state.pos === board.goal; }), 'she reached the one it named').toBe(true);
});

test('Two animals: a log or a rock on the way is jumped and the named one is reached', async ({ page, open, press, proof }) => {
  await dealTwo({ page, open, press }, WITH_THINGS);
  await proof('with-a-thing');
  await walkToTheNamedOne(page, press);
  expect(await page.evaluate(function () { return state.pos === board.goal; })).toBe(true);
});

test('Two animals: touching the other animal answers with the name to walk to', async ({ page, open, press }) => {
  await dealTwo({ page, open, press }, TWO_ANIMALS);
  const asked = await page.evaluate(function () { return window.heard.asked; });
  await press(page.locator('.walk-piece--friend').first());
  await page.clock.runFor(600);
  expect(await page.evaluate(function () { return window.heard.asked; })).toBeGreaterThan(asked);
  expect(await page.evaluate(function () { return window.heard.texts.slice(-1)[0] === 'Walk to the ' + friend.key + '!'; })).toBe(true);
});
