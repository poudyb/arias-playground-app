const { atEverySize, playUntil, expect } = require('./play');

function counting(page) {
  return page.evaluate(function () {
    return {
      counted: document.querySelectorAll('.tray--result .is-counted').length,
      busy: document.querySelector('.count-btn').classList.contains('is-counting')
    };
  });
}

atEverySize(function (test) {
  test('on a device with no voice, whatever waits for the words to finish still carries on', async ({ page, open, press }) => {
    await page.addInitScript(function () {
      Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
    });
    await open('calculator.html');
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    for (const key of ['3', '+', '4', '=']) await press(page.locator('.calc-key[data-key="' + key + '"]'));
    await playUntil(page, function () { return !document.querySelector('.calc-key[data-key="+"]').disabled; }, 15000);
    await press(page.locator('.count-btn'));
    await page.clock.runFor(1200);
    const partWay = await counting(page);
    expect(partWay.busy).toBe(true);
    expect(partWay.counted).toBeGreaterThanOrEqual(1);
    expect(partWay.counted).toBeLessThan(7);
    await page.clock.runFor(5000);
    expect(await counting(page)).toEqual({ counted: 7, busy: false });
  });
});
