const { atEverySize, standInVoice, expect } = require('./play');

atEverySize(function (test) {
  test('the countdown is beside the title around New Year, with a gap, and at no other time', { tag: '@core' }, async ({ page, press, proof }) => {
    await page.goto('/index.html?season=christmas');
    await expect(page.locator('.special-card')).toBeHidden();
    await page.clock.setSystemTime(new Date('2026-12-30T17:00:00'));
    await page.goto('/index.html?season=today');
    await page.clock.runFor(700);
    await expect(page.locator('html')).toHaveAttribute('data-season', 'christmas');
    const card = await page.locator('.special-card').boundingBox();
    const title = await page.locator('.portal-title').boundingBox();
    const games = await page.locator('.game-grid').first().boundingBox();
    expect(card.x).toBeGreaterThanOrEqual(0);
    expect(card.y).toBeGreaterThanOrEqual(0);
    expect(card.x + card.width).toBeLessThan(title.x - 8);
    expect(card.y + card.height).toBeLessThanOrEqual(games.y);
    await proof('beside-the-title');
    await press(page.locator('.special-card'));
    await page.waitForURL('/countdown.html');
  });

  test('countdown.html: every button has a sound and a show of its own', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await open('countdown.html');
    const shows = { blower: '.act--blower', bell: '.act--bell', clink: '.glass', drum: 'body.is-rolling', trumpet: '.act--note' };
    await page.evaluate(function () {
      window.played = [];
      Object.keys(sounds).forEach(function (name) {
        const play = sounds[name];
        sounds[name] = function () { window.played.push(name); return play(); };
      });
    });
    for (const name of Object.keys(shows)) {
      await press(page.locator('.party button[data-act="' + name + '"]'));
      await page.clock.runFor(250);
      expect(await page.locator(shows[name]).count(), name + ' shows something').toBeGreaterThan(0);
      await proof('party-' + name);
      await page.clock.runFor(3000);
      await expect(page.locator(shows[name]), name + ' clears away').toHaveCount(0);
    }
    expect(await page.evaluate(function () { return window.played; })).toEqual(Object.keys(shows));
  });

  test('countdown.html: one tap counts 20 to a New Year party, the voice says 15 and then 11 to 1', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await standInVoice(page, 500);
    await page.addInitScript(function () {
      window.aloud = [];
      window.silent = [];
      window.screenHeld = 0;
      Object.defineProperty(navigator, 'wakeLock', { value: { request: async function () {
        window.screenHeld += 1;
        return Object.assign(new EventTarget(), { release: async function () { window.screenHeld -= 1; } });
      } } });
      const speak = speechSynthesis.speak;
      speechSynthesis.speak = function (line) {
        if (line.text) (line.volume ? aloud : silent).push(line.text);
        speak(line);
      };
    });
    await open('countdown.html');
    await page.clock.runFor(300);
    await proof('ready');
    const low = await page.evaluate(function () {
      const box = ball.getBoundingClientRect();
      const line = countEl.getBoundingClientRect();
      const pen = document.createElement('canvas').getContext('2d');
      const style = getComputedStyle(countEl);
      pen.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      const ink = pen.measureText(countEl.textContent);
      const baseline = line.top + line.height / 2 + (ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2;
      return (baseline - (ink.actualBoundingBoxAscent - ink.actualBoundingBoxDescent) / 2 - box.top - box.height / 2) / box.height;
    });
    expect(low, 'how far the number sits below the middle of the ball').toBeLessThan(0.0095);
    expect(low).toBeGreaterThan(0.0015);
    const ball = await page.locator('#ball').boundingBox();
    await press(page.locator('#app-main'), { position: { x: ball.x - 60, y: ball.y + 200 } });
    await expect(page.locator('#count')).toHaveText('20');
    const slide = await page.evaluate(function () {
      const fall = document.getElementById('ball').getAnimations().find(function (move) { return move.transitionProperty === 'transform'; });
      const heights = [4200, 4500, 4800, 5100].map(function (at) {
        fall.currentTime = at;
        return document.getElementById('ball').getBoundingClientRect().top;
      });
      return { lasts: fall.effect.getTiming().duration, steps: heights.slice(1).map(function (height, i) { return height - heights[i]; }) };
    });
    expect(slide.lasts, 'down the whole time, to the bottom at zero').toBe(20000);
    slide.steps.forEach(function (step) { expect(step, 'moving between the numbers too, always as fast').toBeCloseTo(slide.steps[0], 0); });
    expect(slide.steps[0]).toBeGreaterThan(2);
    await page.clock.runFor(5300);
    await expect(page.locator('#count')).toHaveText('15');
    await expect(page.locator('#ball')).toHaveClass(/is-fifteen/);
    await proof('fifteen');
    expect(await page.evaluate(function () { return sparks.length; }), 'fifteen is a quiet surprise').toBe(0);
    for (let i = 0; i < 14; i++) await page.clock.runFor(1000);
    await expect(page.locator('#count')).toHaveText('1');
    await press(page.locator('.party button').first());
    await page.clock.runFor(1500);
    await expect(page.locator('#wish')).toBeVisible();
    await page.clock.runFor(1500);
    await expect(page.locator('#count')).toHaveText('2027');
    expect(await page.evaluate(function () { return screenHeld; }), 'the screen stays on for the song').toBe(1);
    await proof('party');
    expect(await page.evaluate(function () { return aloud; })).toEqual(['Fifteen!', 'Eleven!', 'Ten!', 'Nine!', 'Eight!', 'Seven!', 'Six!', 'Five!', 'Four!', 'Three!', 'Two!', 'One!', 'Happy New Year!']);
    expect(await page.evaluate(function () { return silent; }), 'keeps the voice awake, so the next number is on time').toEqual(['Twenty!', 'Nineteen!', 'Eighteen!', 'Seventeen!', 'Sixteen!', 'Fourteen!', 'Thirteen!', 'Twelve!']);
    for (let i = 0; i < 26; i++) await page.clock.runFor(1000);
    await expect(page.locator('#count')).toHaveText('20');
    expect(await page.evaluate(function () { return screenHeld; }), 'and may sleep again after it').toBe(0);
  });
});
