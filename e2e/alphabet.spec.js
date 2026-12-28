const { atEverySize, expect } = require('./play');

atEverySize(function (test) {
  test('a small letter is fainter than the capital beside it', async ({ page, open, proof }) => {
    // Every group unlocked, so all the letters show as pairs.
    await page.evaluate(function () {
      localStorage.setItem('ariaAlphabetCasePairing', JSON.stringify({ rung: 5, hits: 0, misses: 0 }));
    });
    await open('alphabet.html');
    for (const pair of [page.locator('#letter'), page.locator('.grid-btn[data-key="G"]')]) {
      await expect(pair).toHaveText(/^([A-Z])[a-z]$/);
      await expect(pair.locator('.small-twin')).toHaveCSS('opacity', '0.5');
    }
    await page.clock.runFor(1000);
    await proof('letter-pairs');
  });

  test('the big letter never covers a tile she can touch', { tag: '@core' }, async ({ page, open, press, hasTouch }) => {
    if (!hasTouch) return;
    for (const game of ['alphabet.html', 'numbers.html']) {
      await open(game);
      await press(page.locator('.mode-btn[data-mode="freeplay"]'));
      await press(page.locator('.grid-btn').first());
      for (const [ms, when] of [[300, 'while it shows'], [3000, 'once it has faded']]) {
        await page.clock.runFor(ms);
        await expect(page.locator('#letter')).toBeVisible();
        const covered = await page.locator('.grid-btn').evaluateAll(function (tiles) {
          return tiles.filter(function (tile) {
            const box = tile.getBoundingClientRect();
            return !tile.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
          }).map(function (tile) { return tile.dataset.key; });
        });
        expect(covered, 'tiles covered ' + when + ' on ' + game).toEqual([]);
      }
      await page.goBack();
    }
  });
});
