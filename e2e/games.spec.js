const { atEverySize, drawLess, expect } = require('./play');

atEverySize(function (test) {
  test('every game on the home page opens without errors', { tag: '@after-push' }, async ({ page, openFromHome, proof }) => {
    await page.goto('/index.html');
    const games = await page.locator('a[href$=".html"]').evaluateAll(function (links) {
      return links.map(function (link) { return link.getAttribute('href'); });
    });
    expect(games.length).toBeGreaterThan(0);
    await proof('home');
    await drawLess(page);
    for (const game of games) {
      await openFromHome(game);
      await page.clock.runFor(1000);
      const free = page.locator('.mode-btn[data-mode="freeplay"]');
      const isFirst = await page.locator('.mode-btn[data-mode="freeplay"]:first-child').count() > 0;
      if (await free.count() && !isFirst) await expect(free, game + ' opens on Free Play').not.toHaveClass(/\bactive\b/);
      const flashing = await page.locator('body *').evaluateAll(function (parts) {
        return parts.filter(function (part) { return getComputedStyle(part).webkitTapHighlightColor !== 'rgba(0, 0, 0, 0)'; })
          .map(function (part) { return part.id || part.getAttribute('class') || part.tagName; });
      });
      expect(flashing, 'parts of ' + game + ' where the browser flashes a square over her touch').toEqual([]);
      await proof(game.replace('.html', ''));
      await page.goBack();
    }
  });
});
