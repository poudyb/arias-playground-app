const { readdirSync } = require('node:fs');
const { atEverySize, expect } = require('./play');

const PAGES = readdirSync('.').filter(function (file) { return file.endsWith('.html'); });
const PARTS = 4;
const STEPS = 12;

async function letItZoomLikeSafari(page) {
  await page.route('**/*.html*', async function (route) {
    const response = await route.fetch();
    const body = (await response.text()).replace(/, maximum-scale=1\.0, user-scalable=no/, '');
    await route.fulfill({ response, body });
  });
}

async function pinchTogether(wire, { width, height }) {
  const fingers = function (step) {
    const apart = 0.45 - 0.4 * step / STEPS;
    return [{ id: 1, x: width * (0.5 - apart), y: height / 2 }, { id: 2, x: width * (0.5 + apart), y: height / 2 }];
  };
  await wire.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(0) });
  for (let step = 1; step <= STEPS; step++) {
    await wire.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(step) });
  }
  await wire.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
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
        await pinchTogether(wire, page.viewportSize());
        await expect.poll(zoom, { message: name + ' pinched back out' }).toBeLessThan(1.05);
      }
    });
  }
});
