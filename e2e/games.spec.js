const { test, expect } = require('./play');

test('every game on the home page opens without errors', async ({ page, press, proof }) => {
  const games = await page.locator('a[href$=".html"]').evaluateAll(function (links) {
    return links.map(function (link) { return link.getAttribute('href'); });
  });
  expect(games.length).toBeGreaterThan(0);
  await proof('home');
  for (const game of games) {
    await press(page.locator('a[href="' + game + '"]'));
    await expect(page).toHaveURL(new RegExp('/' + game + '$'));
    await page.waitForLoadState('load');
    await proof(game.replace('.html', ''));
    await page.goBack();
  }
});
