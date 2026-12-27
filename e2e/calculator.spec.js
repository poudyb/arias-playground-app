const { atEverySize, playUntil, expect } = require('./play');

function answerLanded() {
  return !document.querySelector('.calc-key[data-key="+"]').disabled;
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
  test('dark mode leaves no black circles behind moving dots', async ({ page, open, press, proof }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open('calculator.html');
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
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
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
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
    await proof('nineteen-in-ten-frames');
  });

  test('a number take away itself leaves an empty dish at zero', async ({ page, open, press, proof }) => {
    await open('calculator.html');
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    for (const key of ['5', '-', '5', '=']) {
      await press(page.locator('.calc-key[data-key="' + key + '"]'));
    }
    await landAnswer(page);
    await expect(page.locator('.tray--result .dot')).toHaveCount(0);
    await expect(page.locator('.calc-key[data-key="+"]')).toBeEnabled();
    await expect(page.locator('.calc-key[data-key="-"]')).toBeDisabled();
    await proof('zero-empty-dish');
  });
});
