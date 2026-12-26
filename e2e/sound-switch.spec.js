const { atEverySize, expect } = require('./play');

async function listen(page) {
  await page.addInitScript(function () {
    window.heard = { said: 0, played: 0, wiggles: 0 };
    const Utterance = window.SpeechSynthesisUtterance;
    window.SpeechSynthesisUtterance = function (text) {
      window.heard.said += 1;
      return new Utterance(text);
    };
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
  });
}

function heard(page) {
  return page.evaluate(function () { return window.heard; });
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
    expect(await heard(page)).toEqual({ said: 0, played: 0, wiggles: 1 });
    await proof('memory-sound-off');

    await page.clock.runFor(1000);
    await matchAPair(page, press);
    await page.clock.runFor(2000);
    const after = await heard(page);
    expect([after.said, after.played]).toEqual([0, 0]);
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
});
