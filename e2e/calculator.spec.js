const { atEverySize, playUntil, standInVoice, expect } = require('./play');

function answerLanded() {
  return !document.querySelector('.calc-key[data-key="+"]').disabled;
}

async function type(page, press, keys) {
  for (const key of keys) await press(page.locator('.calc-key[data-key="' + key + '"]'));
}

async function landAnswer(page) {
  await playUntil(page, answerLanded, 15000);
  await page.evaluate(function () {
    for (const motion of document.getAnimations()) {
      if (motion.effect.getTiming().iterations !== Infinity) motion.finish();
    }
  });
}

atEverySize(function (test) {
  test('Clear is red by day and by night', async ({ page, open }) => {
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme });
      await open('calculator.html');
      await expect(page.locator('.calc-key--clear')).toHaveCSS('background-color', 'rgb(229, 57, 53)');
    }
  });

  test('dark mode leaves no black circles behind moving dots', async ({ page, open, press, proof }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open('calculator.html');
    for (const key of ['3', '+', '2', '=']) {
      await press(page.locator('.calc-key[data-key="' + key + '"]'));
    }
    const slots = page.locator('.tray--result .slot');
    await expect(slots).toHaveCount(5);
    await slots.locator('.dot').evaluateAll(function (dots) {
      for (const dot of dots) {
        for (const motion of dot.getAnimations()) {
          motion.pause();
          motion.currentTime = motion.effect.getTiming().duration / 4;
        }
      }
    });
    await proof('dark-addition');
    await expect(slots.first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  });

  test('past 18 the answer leaves rows of dots for ten frames', async ({ page, open, press, proof }) => {
    await open('calculator.html');
    const result = page.locator('.tray--result');
    for (const key of ['9', '+', '9', '=']) {
      await press(page.locator('.calc-key[data-key="' + key + '"]'));
    }
    await landAnswer(page);
    await expect(result.locator('.dot')).toHaveCount(18);
    await expect(result).not.toHaveClass(/tray--frames/);
    await proof('eighteen-in-rows');
    for (const key of ['+', '1', '=']) {
      await press(page.locator('.calc-key[data-key="' + key + '"]'));
    }
    await landAnswer(page);
    await expect(result).toHaveClass(/tray--frames/);
    const frames = result.locator('.frame');
    await expect(frames).toHaveCount(2);
    await expect(frames.nth(0).locator('.dot')).toHaveCount(10);
    await expect(frames.nth(1).locator('.slot')).toHaveCount(10);
    await expect(frames.nth(1).locator('.dot')).toHaveCount(9);
    await expect(frames.nth(1).locator('.slot').last().locator('.dot')).toHaveCount(0);
    await expect(result.locator('.slot--open'), 'an empty ring in the answer').toHaveCount(0);
    await proof('nineteen-in-ten-frames');
  });

  test('a number take away itself leaves an empty dish at zero', async ({ page, open, press, proof }) => {
    await open('calculator.html');
    for (const key of ['5', '-', '5', '=']) {
      await press(page.locator('.calc-key[data-key="' + key + '"]'));
    }
    await landAnswer(page);
    await expect(page.locator('.tray--result .dot')).toHaveCount(0);
    await expect(page.locator('.calc-key[data-key="+"]')).toBeEnabled();
    await expect(page.locator('.calc-key[data-key="-"]')).toBeDisabled();
    await proof('zero-empty-dish');
  });

  test('minus takes the dots away one at a time, and leaves a gap for each', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await open('calculator.html');
    await expect(page.locator('.mode-btn.active')).toHaveAttribute('data-mode', 'freeplay');
    await type(page, press, ['7', '-', '3']);
    const taken = page.locator('.tray--b .slot--take');
    await expect(taken).toHaveCount(3);
    await expect(page.locator('.tray--a .dot')).toHaveCount(7);
    await proof('three-to-take');
    await type(page, press, ['=']);
    const seen = [];
    await playUntil(page, function () { return document.querySelectorAll('.tray--b .dot').length === 1; }, 3000);
    seen.push(await page.locator('.tray--a .dot').count());
    await playUntil(page, function () { return document.querySelectorAll('.tray--b .dot').length === 3; }, 3000);
    seen.push(await page.locator('.tray--a .dot').count());
    expect(seen).toEqual([6, 4]);
    await expect(page.locator('.tray--a .slot--open')).toHaveCount(3);
    await proof('three-taken');
    await landAnswer(page);
    await expect(page.locator('.tray--result .dot')).toHaveCount(4);
    await proof('four-left');
  });

  test('C is small and red, always there, and takes back only the last thing', async ({ page, open, press, proof }) => {
    await open('calculator.html');
    const clear = page.locator('.calc-key[data-key="C"]');
    const screen = page.locator('.calc-screen');
    await expect(clear).toBeEnabled();
    const small = await clear.boundingBox();
    const seven = await page.locator('.calc-key[data-key="7"]').boundingBox();
    expect(small.width).toBeLessThan(seven.width);
    expect(small.height).toBeLessThan(seven.height);
    await type(page, press, ['5', '+', '4', '=']);
    await expect(clear).toBeEnabled();
    const left = [];
    for (let i = 0; i < 4; i++) {
      await press(clear);
      left.push([await screen.innerText(), await page.locator('.tray--a .dot').count(), await page.locator('.tray--b .dot').count()]);
      if (i === 0) await proof('answer-taken-back');
    }
    expect(left.map(function (step) { return [step[0].replace(/\s/g, ''), step[1], step[2]]; }))
      .toEqual([['5+4', 5, 4], ['5+', 5, 0], ['5', 5, 0], ['', 0, 0]]);
    await expect(page.locator('.calc-key[data-key="7"]')).toBeEnabled();
    await page.clock.runFor(6000);
    await expect(page.locator('.tray--result .dot')).toHaveCount(0);
  });

  test('after an answer no number can wipe the sum: plus, minus and C are what is left', async ({ page, open, press, proof }) => {
    const lit = function () {
      return page.locator('.calc-key:not(:disabled)').evaluateAll(function (keys) { return keys.map(function (key) { return key.dataset.key; }).sort().join(''); });
    };
    await open('calculator.html');
    await type(page, press, ['5', '+', '4', '=']);
    await landAnswer(page);
    expect(await lit()).toBe('+-C');
    await proof('numbers-dark-after-answer');
    await type(page, press, ['+', '2', '=']);
    await landAnswer(page);
    await expect(page.locator('.tray--result .dot')).toHaveCount(11);
    for (let i = 0; i < 4; i++) await press(page.locator('.calc-key[data-key="C"]'));
    await expect(page.locator('.calc-key[data-key="7"]')).toBeEnabled();
  });

  test('counted the wrong way round, she clears the numbers and counts again, so 15 lands on a blue dot', async ({ page, open, press, proof }) => {
    await open('calculator.html');
    const again = page.locator('.recount-btn');
    const counted = page.locator('.dots-board .is-counted');
    const places = function () {
      return page.evaluate(function () {
        return ['.count-btn', '.dots-board', '.calc', '.calc-screen'].map(function (part) {
          const box = document.querySelector(part).getBoundingClientRect();
          return [box.x, box.y, box.width, box.height].map(Math.round);
        });
      });
    };
    await expect(again).toBeHidden();
    await type(page, press, ['9', '+', '9', '=']);
    await landAnswer(page);
    await expect(again).toBeHidden();
    const before = await places();
    const green = page.locator('.tray--result .dot:not(.dot--b)');
    const blue = page.locator('.tray--result .dot--b');
    await expect(green).toHaveCount(9);
    for (let i = 0; i < 9; i++) await press(blue.nth(i));
    for (let i = 0; i < 5; i++) await press(green.nth(i));
    await expect(counted).toHaveCount(14);
    await proof('fifteen-would-be-green');
    await expect(again).toBeVisible();
    expect(await places(), 'something moved to make room for the button').toEqual(before);
    const [button, board] = [await again.boundingBox(), await page.locator('.dots-board').boundingBox()];
    expect(button.y, 'the button lies over the dots').toBeGreaterThanOrEqual(board.y + board.height);
    expect(button.width).toBeLessThan((await page.locator('.count-btn').boundingBox()).width);
    await press(again);
    await expect(counted).toHaveCount(0);
    await expect(again).toBeHidden();
    await expect(page.locator('.tray--result .dot')).toHaveCount(18);
    expect((await page.locator('.calc-screen').innerText()).replace(/\s/g, '')).toBe('9+9=18');
    for (let i = 0; i < 9; i++) await press(green.nth(i));
    for (let i = 0; i < 6; i++) await press(blue.nth(i));
    await expect(blue.nth(5)).toHaveText('15');
    await proof('fifteen-is-blue');
  });

  test('counting again before the answer clears both numbers, even while 1 2 3 is counting', async ({ page, open, press }) => {
    await standInVoice(page, 400);
    await open('calculator.html');
    await type(page, press, ['4', '+', '3']);
    await press(page.locator('.tray--a .dot').first());
    await press(page.locator('.tray--b .dot').first());
    await expect(page.locator('.dots-board .is-counted')).toHaveCount(2);
    await press(page.locator('.recount-btn'));
    await expect(page.locator('.dots-board .is-counted')).toHaveCount(0);
    await press(page.locator('.count-btn'));
    await playUntil(page, function () { return document.querySelectorAll('.is-counted').length >= 2; }, 6000);
    await press(page.locator('.recount-btn'));
    await page.clock.runFor(4000);
    await expect(page.locator('.dots-board .is-counted'), 'it went on counting').toHaveCount(0);
    expect((await page.locator('.calc-screen').innerText()).replace(/\s/g, '')).toBe('4+3');
  });

  test('Quiz has the same C, and lets her change a number', async ({ page, open, press, proof }) => {
    await open('calculator.html');
    await press(page.locator('.mode-btn[data-mode="quiz"]'));
    const target = Number(await page.locator('.make-goal__num').innerText());
    await type(page, press, ['1', '+']);
    await proof('quiz-with-clear');
    await type(page, press, ['C', 'C']);
    await expect(page.locator('.calc-cell--a')).toBeEmpty();
    const first = target > 2 ? 2 : 1;
    await type(page, press, [String(first), '+', String(target - first), '=']);
    await expect(page.locator('.calc-key[data-key="C"]')).toBeDisabled();
    await playUntil(page, function () { return document.querySelector('.make-goal.is-made'); }, 4000);
  });
});
