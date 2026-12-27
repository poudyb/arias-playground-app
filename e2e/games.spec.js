const { atEverySize, expect } = require('./play');

atEverySize(function (test) {
  test('every game on the home page opens without errors', async ({ page, open, proof }) => {
    const games = await page.locator('a[href$=".html"]').evaluateAll(function (links) {
      return links.map(function (link) { return link.getAttribute('href'); });
    });
    expect(games.length).toBeGreaterThan(0);
    await proof('home');
    for (const game of games) {
      await open(game);
      await page.clock.runFor(1000);
      const free = page.locator('.mode-btn[data-mode="freeplay"]');
      if (await free.count()) await expect(free, game + ' opens on Free Play').not.toHaveClass(/\bactive\b/);
      await proof(game.replace('.html', ''));
      await page.goBack();
    }
  });
});
