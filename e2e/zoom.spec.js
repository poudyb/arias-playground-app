const { readdirSync } = require('node:fs');
const { atEverySize, expect } = require('./play');

const PAGES = readdirSync('.').filter(function (file) { return file.endsWith('.html'); });
const PARTS = 4;

async function letItZoomLikeSafari(page) {
  await page.route('**/*.html*', async function (route) {
    const response = await route.fetch();
    const body = (await response.text()).replace(/, maximum-scale=1\.0, user-scalable=no/, '');
    await route.fulfill({ response, body });
  });
}

atEverySize(function (test) {
  for (let part = 0; part < PARTS; part++) {
    test('a page left zoomed in can always be pinched back out, part ' + (part + 1), async ({ page }) => {
      await letItZoomLikeSafari(page);
      const wire = await page.context().newCDPSession(page);
      const zoom = function () { return page.evaluate(function () { return window.visualViewport.scale; }); };
      for (const name of PAGES.filter(function (_, i) { return i % PARTS === part; })) {
        await page.goto('/' + name);
        await wire.send('Emulation.setPageScaleFactor', { pageScaleFactor: 3 });
        await expect.poll(zoom, { message: name + ' zoomed in' }).toBeGreaterThan(2.5);
        const middle = await page.evaluate(function () { return { x: visualViewport.width / 2, y: visualViewport.height / 2 }; });
        await wire.send('Input.synthesizePinchGesture', { ...middle, scaleFactor: 0.2, relativeSpeed: 3000, gestureSourceType: 'touch' });
        await expect.poll(zoom, { message: name + ' pinched back out' }).toBeLessThan(1.05);
      }
    });
  }
});
