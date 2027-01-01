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

function middleIfReady(el) {
  const endItsMoves = function (part) {
    part.getAnimations().filter(function (motion) {
      return motion.playState === 'running' && motion.effect.getComputedTiming().endTime !== Infinity;
    }).forEach(function (motion) { motion.finish(); });
  };
  if (el.matches(':disabled') || !el.checkVisibility({ visibilityProperty: true })) return null;
  for (let part = el; part; part = part.parentElement) endItsMoves(part);
  const box = el.getBoundingClientRect();
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  return el.contains(document.elementFromPoint(middle.x, middle.y)) ? middle : null;
}

async function photograph(page, testInfo, name) {
  const file = testInfo.outputPath(name + '.jpg');
  await page.screenshot({ path: file, type: 'jpeg', scale: 'css' });
  testInfo.attachments.push({ name: name, path: file, contentType: 'image/jpeg' });
}

const test = base.test.extend({
  page: async ({ page }, use, testInfo) => {
    const errors = [];
    page.on('pageerror', function (error) { errors.push(error.message); });
    page.on('console', function (message) {
      const url = message.location().url;
      if (message.type() === 'error' && !url.endsWith('/favicon.ico')) errors.push(message.text() + ' ' + url);
    });
    await page.clock.install({ time: new Date(DAY.getTime() - 60000) });
    await page.clock.pauseAt(DAY);
    await page.goto('/e2e/blank.html');
    await use(page);
    if (errors.length || testInfo.status !== testInfo.expectedStatus) await photograph(page, testInfo, 'when-it-broke');
    base.expect(errors, 'errors in the page').toEqual([]);
  },

  press: async ({ page, hasTouch }, use) => {
    await use(async function (target, options) {
      const spot = options ? null : await target.evaluate(middleIfReady);
      if (!spot) return hasTouch ? target.tap(options) : target.click(options);
      return hasTouch ? page.touchscreen.tap(spot.x, spot.y) : page.mouse.click(spot.x, spot.y);
    });
  },

  open: async ({ page }, use) => {
    await use(function (game) { return page.goto('/' + game); });
  },

  openFromHome: async ({ page, press }, use) => {
    await use(async function (game) {
      await press(page.locator('a[href="' + game + '"]'));
      await page.waitForURL('/' + game);
    });
  },

  proof: async ({ page }, use, testInfo) => {
    await use(function (name) { return photograph(page, testInfo, name); });
  }
});

async function drawLess(page) {
  await page.addInitScript(function () {
    window.requestAnimationFrame = function (draw) {
      return setTimeout(function () { draw(performance.now()); }, 40);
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
    window.heard = { asked: 0, said: 0, played: 0, texts: [], finished: [] };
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
        window.heard.finished.push(utterance.text);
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

module.exports = { SIZES, test, atEverySize, drawLess, playUntil, standInVoice, expect: base.expect };
