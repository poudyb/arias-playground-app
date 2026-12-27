const { readdirSync } = require('node:fs');
const { atEverySize, expect } = require('./play');

const PAGES = readdirSync('.').filter(function (file) { return file.endsWith('.html'); });
const PARTS = 3;

function sayItTurnedTooSoon() {
  window.addEventListener('resize', function (event) {
    if (event.isTrusted) event.stopImmediatePropagation();
  }, true);
}

async function turn(page) {
  const { width, height } = page.viewportSize();
  await page.evaluate(function () { window.dispatchEvent(new Event('resize')); });
  await page.setViewportSize({ width: height, height: width });
}

function outOfShape(page) {
  return page.evaluate(function () {
    const wrong = Array.from(document.querySelectorAll('canvas:not(.season-pile), .season-pile.is-there')).filter(function (canvas) {
      const box = canvas.getBoundingClientRect();
      return box.width > 1 && box.height > 1 && Math.abs(canvas.width / canvas.height / (box.width / box.height) - 1) > 0.02;
    }).map(function (canvas) { return canvas.id || canvas.className; });
    const field = document.getElementById('maze-field');
    if (field) {
      const stage = document.getElementById('maze-stage');
      const fills = Math.max(field.offsetWidth / stage.clientWidth, field.offsetHeight / stage.clientHeight);
      if (fills > 1 || fills < 0.8) wrong.push('the maze fills ' + fills.toFixed(2));
    }
    const row = document.getElementById('walk-row');
    if (row && typeof board !== 'undefined' && board) {
      const across = parseFloat(row.style.getPropertyValue('--slot')) * board.things.length / row.clientWidth;
      if (Math.abs(across - 1) > 0.02) wrong.push('the walk is ' + across.toFixed(2) + ' of its row');
    }
    if (document.documentElement.scrollWidth > window.innerWidth) wrong.push('the page is wider than the screen');
    return wrong;
  });
}

atEverySize(function (test) {
  for (let part = 0; part < PARTS; part++) {
    test('turning the screen over and back leaves every page in shape, part ' + (part + 1), async ({ page, press, hasTouch }) => {
      if (!hasTouch) return;
      await page.addInitScript(sayItTurnedTooSoon);
      for (const name of PAGES.filter(function (_, i) { return i % PARTS === part; })) {
        await page.goto('/' + name + '?season=christmas');
        const who = page.locator('.who-card').first();
        if (await who.isVisible()) await press(who);
        await page.clock.runFor(800);
        expect(await outOfShape(page), name + ' before').toEqual([]);
        for (const turned of [' turned', ' turned back']) {
          await turn(page);
          await expect.poll(async function () {
            await page.clock.runFor(200);
            return outOfShape(page);
          }, { message: name + turned }).toEqual([]);
        }
      }
    });
  }

  test('Dots: after a turn and back, a dot is round and answers where it is drawn', async ({ page, press, hasTouch, proof }) => {
    if (!hasTouch) return;
    await page.addInitScript(sayItTurnedTooSoon);
    await page.goto('/dots.html?season=none');
    await page.clock.runFor(1500);
    const round = function () {
      return page.evaluate(function () {
        const box = canvasEl.getBoundingClientRect();
        return Math.abs(canvasEl.width / box.width - canvasEl.height / box.height) < 0.02 && Math.abs(view.x * 2 + (picture.box.x * 2 + picture.box.w) * view.u - box.width) < 1;
      });
    };
    for (const name of ['turned', 'turned-back']) {
      await turn(page);
      await expect.poll(round, { message: name }).toBe(true);
      await page.clock.runFor(100);
      await proof(name);
    }
    const first = await page.evaluate(function () { return toPx(picture.points[picture.dots[0]]); });
    await press(page.locator('#puzzle-canvas'), { position: { x: first[0], y: first[1] } });
    expect(await page.evaluate(function () { return picture.at; })).toBe(1);
  });
});
