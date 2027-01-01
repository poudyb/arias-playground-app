const { atEverySize, standInVoice, expect } = require('./play');

let sizes = 0;

atEverySize(function (test) {
  const isFirstSize = sizes++ === 0;
  if (!isFirstSize) return;

  function hold(page, file) {
    let letGo;
    const wait = new Promise(function (go) { letGo = go; });
    return page.route('**/' + file, async function (route) {
      await wait;
      await route.continue();
    }).then(function () { return letGo; });
  }

  function isShown(page) {
    return page.evaluate(function () { return getComputedStyle(document.body).visibility === 'visible'; });
  }

  test('a game shows nothing until it is dressed for the holiday, dots.html', { tag: '@core' }, async ({ page }) => {
    const letGo = await hold(page, 'shared/season.js');
    await page.goto('/dots.html?season=christmas', { waitUntil: 'commit' });
    await page.waitForSelector('#app-main', { state: 'attached' });
    expect(await isShown(page)).toBe(false);
    letGo();
    await expect.poll(function () { return isShown(page); }).toBe(true);
    await expect(page.locator('html')).toHaveClass(/season-on/);
  });

  test('the home page opens from the saved copy with its painting, index.html', { tag: '@core' }, async ({ page, proof }) => {
    await page.addInitScript(function () {
      Object.defineProperty(navigator.serviceWorker, 'controller', { get: function () { return {}; } });
    });
    const letGo = await hold(page, 'assets/christmas.webp');
    await page.goto('/index.html?season=christmas', { waitUntil: 'commit' });
    await expect(page.locator('html')).toHaveClass(/season-on/);
    expect(await isShown(page)).toBe(false);
    letGo();
    await expect.poll(async function () {
      await page.clock.runFor(20);
      return isShown(page);
    }).toBe(true);
    await proof('home-opens-painted');
  });

  test('something friendly shows while every other file is still on its way, then makes room, index.html', { tag: '@core' }, async ({ page }) => {
    const letGo = await hold(page, '*.css');
    await page.goto('/index.html?season=christmas', { waitUntil: 'commit' });
    const opening = page.locator('.opening');
    await expect.poll(function () { return opening.evaluate(function (el) { return Number(getComputedStyle(el).opacity); }); }).toBe(1);
    await expect(opening).toContainText("Aria's Playroom");
    letGo();
    await expect(opening).toBeHidden();
    await expect(page.locator('.game-tile').first()).toBeVisible();
  });

  test('a first visit shows the cards at once, over the sky of the holiday, index.html', { tag: '@core' }, async ({ page }) => {
    const letGo = await hold(page, 'shared/season.js');
    await page.goto('/index.html?season=christmas', { waitUntil: 'commit' });
    await page.waitForSelector('.game-tile');
    expect(await page.evaluate(function () {
      return [getComputedStyle(document.documentElement).backgroundImage.slice(0, 15), getComputedStyle(document.body).backgroundImage];
    })).toEqual(['linear-gradient', 'none']);
    letGo();
  });

  test('a quick tap on the next dot never waits for the voice to stop, dots.html', { tag: '@core' }, async ({ page }) => {
    await standInVoice(page, 600);
    await page.addInitScript(function () {
      window.voiceCallsInATap = [];
      let inATap = false;
      window.addEventListener('pointerdown', function () { inATap = true; }, true);
      window.addEventListener('pointerdown', function () { inATap = false; });
      ['speak', 'cancel'].forEach(function (name) {
        const call = window.speechSynthesis[name];
        window.speechSynthesis[name] = function (utterance) {
          if (inATap) window.voiceCallsInATap.push(name);
          return call.call(this, utterance);
        };
      });
    });
    await page.goto('/dots.html');
    await page.clock.runFor(2500);
    for (let i = 0; i < 5; i++) {
      const at = await page.evaluate(function () {
        const box = canvasEl.getBoundingClientRect();
        const spot = spotOf(picture.at);
        return [box.left + spot[0], box.top + spot[1]];
      });
      await page.mouse.click(at[0], at[1]);
      if (i === 0) {
        await page.clock.runFor(200);
        await page.evaluate(function () { window.voiceCallsInATap = []; });
      } else {
        await page.clock.runFor(i === 4 ? 1500 : 60);
      }
    }
    expect(await page.evaluate(function () { return [picture.at, window.voiceCallsInATap]; })).toEqual([5, []]);
    expect(await page.evaluate(function () { return window.heard.finished.slice(-1)[0] === spoken(4); }), 'the newest number is the one she hears').toBe(true);
  });

  test('the sound system is ready before her first tap, dots.html', { tag: '@core' }, async ({ page }) => {
    await page.addInitScript(function () {
      const Real = window.AudioContext;
      window.soundsStarted = 0;
      window.AudioContext = class extends Real { constructor() { super(); window.soundsStarted += 1; } };
    });
    await page.goto('/dots.html');
    await page.clock.runFor(100);
    expect(await page.evaluate(function () { return window.soundsStarted; })).toBe(1);
  });

  test('scenery that stays still is drawn once, not every frame, fishing.html', { tag: '@core' }, async ({ page }) => {
    await page.goto('/fishing.html?season=christmas');
    await page.clock.runFor(500);
    const drawn = await page.evaluate(function () {
      window.painted = 0;
      const [shore, seabed] = [drawShore, drawSeabed];
      window.drawShore = function (c) { window.painted += 1; shore(c); };
      window.drawSeabed = function (c) { window.painted += 1; seabed(c); };
      return true;
    });
    expect(drawn).toBe(true);
    await page.clock.runFor(1000);
    expect(await page.evaluate(function () { return window.painted; })).toBe(0);
  });

  test('an iPad that cannot keep up draws less sharply within a second or so, and stays that way, fishing.html', { tag: '@core' }, async ({ page }) => {
    await page.addInitScript(function () {
      Object.defineProperty(window, 'devicePixelRatio', { value: 2 });
      window.requestAnimationFrame = function (draw) { return setTimeout(function () { draw(performance.now()); }, 50); };
      window.cancelAnimationFrame = clearTimeout;
    });
    const sharpness = function () { return page.evaluate(function () { return canvasEl.width / canvasEl.getBoundingClientRect().width; }); };
    await page.goto('/fishing.html');
    await page.clock.runFor(1300);
    expect(await sharpness()).toBeCloseTo(1.5, 1);
    await page.reload();
    expect(await sharpness()).toBeLessThan(1.6);
  });
});
