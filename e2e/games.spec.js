const { atEverySize, drawLess, expect } = require('./play');
const { PAGES } = require('./shape');

const GAMES = PAGES.filter(function (page) { return page !== 'index.html'; });

const ONLY_THERE_ON = { 'countdown.html': '2026-12-30T17:00:00' };

atEverySize(function (test) {
  for (const game of GAMES) {
    test('its card on the home page opens it without errors, ' + game, { tag: '@after-push' }, async ({ page, openFromHome, proof }) => {
      if (ONLY_THERE_ON[game]) await page.clock.setSystemTime(new Date(ONLY_THERE_ON[game]));
      await page.goto('/index.html');
      await drawLess(page);
      await openFromHome(game);
      await page.clock.runFor(1000);
      await proof(game.replace('.html', ''));
      await page.goBack();
      await page.waitForURL('/index.html');
    });
  }
});
