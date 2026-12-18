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

const test = base.test.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', function (error) { errors.push(error.message); });
    page.on('console', function (message) {
      const url = message.location().url;
      if (message.type() === 'error' && !url.endsWith('/favicon.ico')) errors.push(message.text() + ' ' + url);
    });
    await page.clock.install();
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

function atEverySize(checks) {
  Object.keys(SIZES).forEach(function (name) {
    test.describe(name, function () {
      test.use(SIZES[name]);
      checks(test);
    });
  });
}

module.exports = { atEverySize, expect: base.expect };
