const { atEverySize, playUntil, expect } = require('./play');

const DEVICE_WORD_MS = 500;

async function listen(page) {
  await page.addInitScript(function (wordMs) {
    window.heard = { asked: 0, said: 0, played: 0, wiggles: 0 };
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
  }, DEVICE_WORD_MS);
}

function heard(page) {
  return page.evaluate(function () { return window.heard; });
}

async function sumUp(page, press) {
  for (const key of ['3', '+', '4', '=']) await press(page.locator('.calc-key[data-key="' + key + '"]'));
  await playUntil(page, function () { return !document.querySelector('.calc-key[data-key="+"]').disabled; }, 15000);
}

function counting(page) {
  return page.evaluate(function () {
    return {
      counted: document.querySelectorAll('.tray--result .is-counted').length,
      busy: document.querySelector('.count-btn').classList.contains('is-counting')
    };
  });
}

function saidSoFar(page) {
  return page.evaluate(function () { return window.saidSoFar; });
}

async function matchAPair(page, press) {
  const cards = page.locator('.memory-card');
  await expect(cards).toHaveCount(4);
  const names = await cards.locator('.picture-card__name').allTextContents();
  const second = names.findIndex(function (name, i) { return names.indexOf(name) !== i; });
  await press(cards.nth(names.indexOf(names[second])));
  await press(cards.nth(second));
  await page.clock.runFor(1000);
  await expect(page.locator('.memory-card.is-matched')).toHaveCount(2);
}

atEverySize(function (test) {
  test.beforeEach(async ({ page }) => {
    await page.evaluate(() => sessionStorage.setItem('ariaMemorySession:level', JSON.stringify({ level: 0 })));
  });

  test('sound switched off stays off from page to page, and nothing speaks or plays', async ({ page, open, press, proof }) => {
    const speaker = page.locator('#sound-switch');
    await expect(speaker).toHaveAttribute('aria-pressed', 'true');
    await proof('home-sound-on');
    await press(speaker);
    await expect(speaker).toHaveAttribute('aria-pressed', 'false');
    await proof('home-sound-off');

    await listen(page);
    await open('memory.html');
    await expect(speaker).toHaveAttribute('aria-pressed', 'false');
    await page.clock.runFor(1000);
    expect(await heard(page)).toEqual({ asked: 0, said: 0, played: 0, wiggles: 1 });
    await proof('memory-sound-off');

    await page.clock.runFor(1000);
    await matchAPair(page, press);
    await page.clock.runFor(2000);
    const after = await heard(page);
    expect([after.asked, after.said, after.played]).toEqual([0, 0, 0]);
    expect(after.wiggles).toBeGreaterThan(1);

    await page.reload();
    await expect(speaker).toHaveAttribute('aria-pressed', 'false');
    await page.goto('/index.html');
    await expect(speaker).toHaveAttribute('aria-pressed', 'false');
  });

  test('sound on speaks and plays, so the check with it off is listening', async ({ page, open, press, proof }) => {
    await listen(page);
    await open('memory.html');
    await page.clock.runFor(1000);
    await matchAPair(page, press);
    await expect.poll(async function () { return (await heard(page)).played; }).toBeGreaterThan(0);
    const after = await heard(page);
    expect(after.said).toBeGreaterThan(0);
    expect(after.wiggles).toBe(0);
    await expect(page.locator('#sound-switch')).toHaveAttribute('aria-pressed', 'true');
    await proof('memory-sound-on');
  });

  test('with sound off, words still take as long as saying them, so whatever waits on them carries on', async ({ page, open, press, proof }) => {
    await press(page.locator('#sound-switch'));
    await listen(page);
    await open('calculator.html');
    await sumUp(page, press);
    await press(page.locator('.count-btn'));
    await page.clock.runFor(1200);
    const partWay = await counting(page);
    expect(partWay.busy).toBe(true);
    expect(partWay.counted).toBeGreaterThanOrEqual(1);
    expect(partWay.counted).toBeLessThan(7);
    await proof('count-for-me-sound-off');
    await page.clock.runFor(5000);
    expect(await counting(page)).toEqual({ counted: 7, busy: false });

    await page.evaluate(function () {
      window.saidSoFar = [];
      speakText('Hooray! You did it!').addEventListener('end', function () { window.saidSoFar.push('words'); });
    });
    await page.clock.runFor(200);
    expect(await saidSoFar(page)).toEqual([]);
    await page.clock.runFor(3000);
    expect(await saidSoFar(page)).toEqual(['words']);
    await page.evaluate(function () {
      speakSequence(['three', 'two', 'one'], {
        onPart: function (i) { window.saidSoFar.push(i); },
        onEnd: function () { window.saidSoFar.push('end'); }
      });
    });
    await page.clock.runFor(3000);
    expect(await saidSoFar(page)).toEqual(['words', 0, 1, 2, 'end']);
    expect((await heard(page)).asked).toBe(0);
  });

  test('switching sound off mid-count carries the count on without a word', async ({ page, open, press }) => {
    await listen(page);
    await open('calculator.html');
    await sumUp(page, press);
    await press(page.locator('.count-btn'));
    await page.clock.runFor(700);
    expect((await counting(page)).counted).toBeGreaterThanOrEqual(1);
    const saidBefore = (await heard(page)).said;
    await press(page.locator('#sound-switch'));
    await page.clock.runFor(600);
    expect((await counting(page)).busy).toBe(true);
    await page.clock.runFor(5000);
    expect(await counting(page)).toEqual({ counted: 7, busy: false });
    expect((await heard(page)).said).toBe(saidBefore);
  });
});
