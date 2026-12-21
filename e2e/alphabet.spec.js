const { atEverySize, expect } = require('./play');

atEverySize(function (test) {
  test('a small letter is fainter than the capital beside it', async ({ page, open, press, proof }) => {
    // Every group unlocked, so all the letters show as pairs.
    await page.evaluate(function () {
      localStorage.setItem('ariaAlphabetCasePairing', JSON.stringify({ rung: 5, hits: 0, misses: 0 }));
    });
    await open('alphabet.html');
    await press(page.locator('.mode-btn[data-mode="quiz"]'));
    for (const pair of [page.locator('#letter'), page.locator('.grid-btn[data-key="G"]')]) {
      await expect(pair).toHaveText(/^([A-Z])[a-z]$/);
      await expect(pair.locator('.small-twin')).toHaveCSS('opacity', '0.5');
    }
    await page.clock.runFor(1000);
    await proof('letter-pairs');
  });
});
