const base = require('@playwright/test');

const test = base.test.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', function (error) { errors.push(error.message); });
    page.on('console', function (message) {
      const url = message.location().url;
      if (message.type() === 'error' && !url.endsWith('/favicon.ico')) errors.push(message.text() + ' ' + url);
    });
    await page.goto('/index.html');
    await use(page);
    base.expect(errors, 'errors in the page').toEqual([]);
  },

  press: async ({ hasTouch }, use) => {
    await use(function (target, options) { return hasTouch ? target.tap(options) : target.click(options); });
  },

  proof: async ({ page }, use, testInfo) => {
    await use(async function (name) {
      const file = testInfo.outputPath(name + '.png');
      await page.screenshot({ path: file });
      testInfo.attachments.push({ name: name, path: file, contentType: 'image/png' });
    });
  }
});

module.exports = { test, expect: base.expect };
