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

async function standInVoice(page, wordMs) {
  await page.addInitScript(function (wordMs) {
    window.heard = { asked: 0, said: 0, played: 0, wiggles: 0, texts: [] };
    const voice = new EventTarget();
    let waiting = [];
    let saying = null;
    let timer = null;
    function sayNext() {
      timer = null;
      saying = waiting.shift() || null;
      if (!saying) return;
      const utterance = saying;
      window.heard.said += 1;
      utterance.dispatchEvent(new Event('start'));
      timer = setTimeout(function () {
        saying = null;
        timer = null;
        utterance.dispatchEvent(new Event('end'));
        if (!saying && timer == null) sayNext();
      }, wordMs);
    }
    voice.paused = false;
    voice.resume = function () {};
    voice.getVoices = function () { return [{ name: 'Device voice', lang: 'en-US', default: true }]; };
    voice.speak = function (utterance) {
      window.heard.asked += 1;
      window.heard.texts.push(utterance.text);
      waiting.push(utterance);
      if (!saying && timer == null) timer = setTimeout(sayNext, 0);
    };
    voice.cancel = function () {
      clearTimeout(timer);
      timer = null;
      waiting = [];
      if (!saying) return;
      const cut = saying;
      saying = null;
      setTimeout(function () { cut.dispatchEvent(new Event('error')); }, 0);
    };
    Object.defineProperty(window, 'speechSynthesis', { value: voice, configurable: true });
    [AudioScheduledSourceNode.prototype, AudioBufferSourceNode.prototype].filter(function (node) {
      return Object.prototype.hasOwnProperty.call(node, 'start');
    }).forEach(function (node) {
      const start = node.start;
      node.start = function () {
        window.heard.played += 1;
        return start.apply(this, arguments);
      };
    });
    const add = DOMTokenList.prototype.add;
    DOMTokenList.prototype.add = function () {
      if (Array.prototype.includes.call(arguments, 'is-wiggling')) window.heard.wiggles += 1;
      return add.apply(this, arguments);
    };
  }, wordMs);
}

function atEverySize(checks) {
  Object.keys(SIZES).forEach(function (name) {
    test.describe(name, function () {
      test.use(SIZES[name]);
      checks(test);
    });
  });
}

module.exports = { atEverySize, drawLess, playUntil, standInVoice, expect: base.expect };
