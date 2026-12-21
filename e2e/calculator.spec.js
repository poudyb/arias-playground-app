const { atEverySize, expect } = require('./play');

atEverySize(function (test) {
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
});
