const base = require('@playwright/test');

function ipad(name) {
  const { defaultBrowserType, ...device } = base.devices[name];
  return device;
}

const SIZES = {
  'desktop': { viewport: { width: 1440, height: 900 } },
  'ipad-portrait': ipad('iPad Pro 11'),
  'ipad-landscape': ipad('iPad Pro 11 landscape')
};

// An ordinary day: a holiday dresses the whole app up, and season.spec.js has those.
// E2E_DAY=2026-12-20 plays every other check on a holiday instead.
const DAY = new Date((process.env.E2E_DAY || '2026-08-12') + 'T10:20:00');

const test = base.test.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', function (error) { errors.push(error.message); });
    page.on('console', function (message) {
      const url = message.location().url;
      if (message.type() === 'error' && !url.endsWith('/favicon.ico')) errors.push(message.text() + ' ' + url);
    });
    await page.clock.install({ time: DAY });
    await page.goto('/index.html');
    await use(page);
    base.expect(errors, 'errors in the page').toEqual([]);
  },

  press: async ({ hasTouch }, use) => {
    await use(function (target, options) { return hasTouch ? target.tap(options) : target.click(options); });
  },

  open: async ({ page, press }, use) => {
    await use(async function (game) {
      await press(page.locator('a[href="' + game + '"]'));
      await page.waitForURL('/' + game);
    });
  },

  proof: async ({ page }, use, testInfo) => {
    await use(async function (name) {
      const file = testInfo.outputPath(name + '.jpg');
      await page.screenshot({ path: file, type: 'jpeg', scale: 'css' });
      testInfo.attachments.push({ name: name, path: file, contentType: 'image/jpeg' });
    });
  }
});

// For a game drawn on a canvas. These checks run with no graphics chip, so it
// draws 20 frames a second here, not 60. Call it before `open`.
async function drawLess(page) {
  await page.addInitScript(function () {
    window.requestAnimationFrame = function (draw) {
      return setTimeout(function () { draw(performance.now()); }, 50);
    };
    window.cancelAnimationFrame = function (id) { clearTimeout(id); };
  });
}

// Plays on until `isTrue` holds in the page, for at most `most` ms of its time.
async function playUntil(page, isTrue, most) {
  for (let played = 0; played < most; played += 400) {
    if (await page.evaluate(isTrue)) return;
    await page.clock.runFor(400);
  }
  base.expect(await page.evaluate(isTrue), 'within ' + most + ' ms: ' + isTrue).toBe(true);
}

function atEverySize(checks) {
  Object.keys(SIZES).forEach(function (name) {
    test.describe(name, function () {
      test.use(SIZES[name]);
      checks(test);
    });
  });
}

module.exports = { atEverySize, drawLess, playUntil, expect: base.expect };
