const { atEverySize, drawLess, expect } = require('./play');

const PAGES = ['index', 'alphabet', 'numbers', 'animals', 'shapes', 'colors', 'same-as', 'memory', 'walk', 'maze', 'clock', 'spelling',
  'calculator', 'write', 'paint', 'tangram', 'dots', 'fishing', 'animal-friends', 'opposites'];
const HOLIDAYS = ['christmas', 'new-year', 'valentines', 'st-patricks', 'easter', 'fourth-of-july', 'halloween', 'thanksgiving'];

// They take turns: each of them is on every page at one size, and at every size on a
// third of the pages.
function seasonsFor(size, page) {
  return HOLIDAYS.filter(function (_, i) { return (page + i) % 3 === size; });
}

async function wear(page, name, season) {
  await page.goto('/' + name + '.html?season=' + season);
  await page.clock.runFor(700);
}

// Where the things every game has are, to see that dressing it up moved none of them.
function places(page) {
  return page.evaluate(function () {
    return Array.from(document.querySelectorAll('.home-btn, .mode-btn, #app-main')).map(function (el) {
      const r = el.getBoundingClientRect();
      return [el.id || el.textContent, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(' ');
    });
  });
}

function paintedIn(page, selector) {
  return page.evaluate(function (selector) {
    const at = document.querySelector(selector).getBoundingClientRect();
    if (selector === '#puzzle-canvas') {
      at.x += paper.x;
      at.y += paper.y;
      at.width = paper.w;
    }
    const pile = Array.from(document.querySelectorAll('.season-pile.is-there')).find(function (el) {
      const r = el.getBoundingClientRect();
      return r.left >= at.left - 2 && r.right <= at.right + 2 && r.top < at.top && r.bottom > at.top;
    });
    if (!pile) return 0;
    const pixels = pile.getContext('2d').getImageData(0, 0, pile.width, pile.height).data;
    let n = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 128) n += 1;
    return n / pile.width;
  }, selector);
}

let sizes = 0;

atEverySize(function (test) {
  const size = sizes++;

  const isSideways = size === 2;
  (isSideways ? PAGES : []).forEach(function (name) {
    test('turning the screen never leaves anything wider than it, ' + name, { tag: '@after-push' }, async ({ page }) => {
      const sideways = page.viewportSize();
      await drawLess(page);
      await page.addInitScript(function () {
        window.addEventListener('resize', function () { window.widthOnTurning = document.documentElement.scrollWidth; }, true);
      });
      await page.setViewportSize(sideways);
      await wear(page, name, 'christmas');
      await page.setViewportSize({ width: sideways.height, height: sideways.width });
      await expect.poll(function () { return page.evaluate(function () { return window.widthOnTurning; }); }, name).toBe(sideways.height);
    });
  });

  PAGES.forEach(function (name) {
    test('the holidays are on the page and in the way of nothing, ' + name, { tag: '@after-push' }, async ({ page, proof }) => {
      await drawLess(page);
      await wear(page, name, 'none');
      await expect(page.locator('.season-layer, .season-ledges')).toHaveCount(0);
      const before = await places(page);
      for (const season of seasonsFor(size, PAGES.indexOf(name))) {
        const where = season + ' on ' + name;
        await wear(page, name, season);
        await expect(page.locator('html')).toHaveAttribute('data-holiday', season);
        await expect(page.locator('.season-front')).toHaveCount(1);
        expect(await page.locator('.season-pile.is-there').count(), 'things with something along them, ' + where).toBeGreaterThan(0);
        if (name !== 'index') expect(await places(page), where).toEqual(before);
        const inTheWay = await page.evaluate(function () {
          const found = [];
          for (let x = 8; x < innerWidth; x += 23) {
            for (let y = 8; y < innerHeight; y += 23) {
              const el = document.elementFromPoint(x, y);
              if (el && /season-/.test(el.className)) found.push(el.className + ' at ' + x + ',' + y);
            }
          }
          return found;
        });
        expect(inTheWay, where).toEqual([]);
        await proof(season + '-' + name);
      }
    });
  });

  HOLIDAYS.slice(2).filter(function (_, i) { return i % 3 === size; }).forEach(function (season) {
    test(season + ' goes on and on while she plays the calculator', { tag: '@after-push' }, async ({ page, press, proof }) => {
      await drawLess(page);
      await wear(page, 'calculator', season);
      for (const sum of ['2+3=', 'CCCC6-1=']) {
        await page.clock.runFor(4500);
        for (const key of sum) await press(page.locator('.calc-key[data-key="' + key + '"]'));
        await page.clock.runFor(1500);
        await expect(page.locator('.calc-screen')).toContainText('5');
      }
      await page.clock.runFor(5000);
      const moving = await page.evaluate(function () {
        const front = document.querySelector('.season-front');
        const pixels = front.getContext('2d').getImageData(0, 0, front.width, front.height).data;
        let n = 0;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 60) n += 1;
        return n / (pixels.length / 4);
      });
      expect(moving, 'share of the page with something in front of it').toBeLessThan(0.05);
      expect(await paintedIn(page, '.calc')).toBeGreaterThan(0);
      await proof('goes-on');
    });
  });

  HOLIDAYS.slice(1).concat('blue-fifteen-day').filter(function (_, i) { return i % 3 === size; }).forEach(function (season) {
    test('she can write through ' + season + ' without the decorations covering her stroke', async ({ page, open, press, proof }) => {
      await drawLess(page);
      await wear(page, 'index', season);
      if (season === 'blue-fifteen-day') await page.clock.runFor(5500);
      await proof('holiday-home');
      const art = season + '.webp';
      const [response] = await Promise.all([page.waitForResponse('**/assets/' + art), open('write.html')]);
      expect(response.ok()).toBe(true);
      await press(page.locator('.marker--blue'));
      await page.clock.runFor(3200);
      const writing = page.locator('#puzzle-canvas');
      const scene = await page.evaluate(function () {
        const first = sheet.glyphs[0].traces[0];
        const box = canvasEl.getBoundingClientRect();
        return {
          sky: canvasEl.getContext('2d').getImageData(0, 0, 1, 1).data[3],
          motion: Number(getComputedStyle(document.querySelector('.season-front')).zIndex),
          binding: { x: paper.x + paper.w * 0.5, y: paper.y - 4 },
          path: first.samples.slice(0, 19).map(function (p) {
            const point = toPx(...p);
            return [box.left + point[0], box.top + point[1]];
          })
        };
      });
      expect(scene.sky).toBe(0);
      expect(scene.motion).toBeLessThan(0);
      expect(await paintedIn(page, '#puzzle-canvas')).toBeGreaterThan(0);
      await proof('ready-to-write');
      await press(writing, { position: scene.binding });
      await page.clock.runFor(200);
      expect(await page.evaluate(function () { return sheet.ink.length; })).toBe(0);
      await proof('tap-binding');
      await page.mouse.move(...scene.path[0]);
      await page.mouse.down();
      for (const point of scene.path.slice(1)) await page.mouse.move(...point);
      await page.mouse.up();
      await page.clock.runFor(150);
      expect(await page.evaluate(function () { return sheet.taken; })).toBeGreaterThan(0);
      await proof('keep-going');
    });
  });

  test('Christmas snow lands on the notebook, leaving the letter clear', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await drawLess(page);
    await wear(page, 'index', 'christmas');
    await proof('christmas-eve');
    await open('write.html');
    await page.clock.runFor(900);
    await proof('first-flakes');
    const early = await paintedIn(page, '#puzzle-canvas');
    expect(early).toBeGreaterThan(0);
    await page.clock.runFor(10500);
    const later = await paintedIn(page, '#puzzle-canvas');
    expect(later).toBeGreaterThan(early * 1.3);
    const layers = await page.evaluate(function () {
      const snow = document.querySelector('.season-front');
      const paperLayer = document.getElementById('puzzle-canvas');
      return [getComputedStyle(snow).zIndex, getComputedStyle(paperLayer).zIndex, getComputedStyle(document.body).backgroundImage];
    });
    expect(Number(layers[0])).toBeLessThan(Number(layers[1]) || 0);
    expect(layers[2]).not.toContain('url(');
    await proof('snow-on-the-binding');
    const binding = await page.evaluate(function () { return { x: paper.x + paper.w / 2, y: paper.y - 4 }; });
    await press(page.locator('#puzzle-canvas'), { position: binding });
    await page.clock.runFor(220);
    expect(await paintedIn(page, '#puzzle-canvas')).toBeLessThan(later * 0.6);
    expect(await page.evaluate(function () { return sheet.ink.length; })).toBe(0);
    await proof('snow-in-the-air');
    await press(page.locator('.marker--green'));
    await expect(page.locator('.marker--green')).toHaveClass(/active/);
  });

  test('snow piles up on the calculator, and tumbles off when she presses a key', async ({ page, press, proof }) => {
    await drawLess(page);
    await wear(page, 'calculator', 'christmas');
    await page.clock.runFor(1500);
    const key = page.getByRole('button', { name: 'seven', exact: true });
    const early = await paintedIn(page, '.calc');
    expect(early).toBeGreaterThan(0);
    await page.clock.runFor(15000);
    const later = await paintedIn(page, '.calc');
    expect(later).toBeGreaterThan(early * 1.25);
    await proof('piled-up');
    await press(key);
    await page.clock.runFor(300);
    expect(await paintedIn(page, '.calc')).toBeLessThan(later * 0.6);
    await expect(page.locator('.calc-screen')).toContainText('7');
    await proof('tumbled');
  });

  test('no emoji on the home page can be painted ahead of its card', async ({ page }) => {
    await drawLess(page);
    for (const season of ['none', 'christmas']) {
      await wear(page, 'index', season);
      const holding = await page.evaluate(function () {
        const tiles = Array.from(document.querySelectorAll('.game-tile'));
        const endless = document.getAnimations().filter(function (animation) {
          return animation.playState === 'running' && animation.effect.getTiming().iterations === Infinity &&
            animation.effect.getKeyframes().every(function (frame) { return 'transform' in frame; });
        }).map(function (animation) { return animation.effect.target; });
        const holders = endless.filter(function (el) { return tiles.every(function (tile) { return el.contains(tile); }); });
        return {
          tiles: tiles.length,
          wiggling: tiles.filter(function (tile) { return endless.some(function (el) { return tile.contains(el); }); }).length,
          holders: holders.map(function (el) { return el.localName + ' ' + getComputedStyle(el).transform; })
        };
      });
      expect(holding.tiles).toBeGreaterThan(0);
      expect(holding.wiggling, 'cards with a wiggling emoji, ' + season).toBe(holding.tiles);
      expect(holding.holders, 'what keeps every card painted, ' + season).toEqual(['main matrix(1, 0, 0, 1, 0, 0)']);
    }
  });

  test('at New Year a firework opens where she taps, and many at midnight', { tag: '@core' }, async ({ page, proof }) => {
    await page.clock.setSystemTime(new Date('2026-12-31T23:50:00'));
    await page.goto('/index.html');
    await page.clock.runFor(700);
    const inked = function (layer, box) {
      return page.evaluate(function ([layer, box]) {
        const canvas = document.querySelector(layer);
        const [x, y, w, h] = box || [0, 0, canvas.width, canvas.height];
        const pixels = canvas.getContext('2d').getImageData(x, y, w, h).data;
        let n = 0;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 60) n += 1;
        return n;
      }, [layer, box]);
    };
    const card = await page.locator('.game-tile').first().boundingBox();
    const at = [Math.round(card.x + card.width / 2), Math.round(card.y + card.height / 2)];
    const around = [at[0] - 40, at[1] - 40, 80, 80];
    expect(await inked('.season-front', around)).toBe(0);
    await page.evaluate(function ([x, y]) {
      document.elementFromPoint(x, y).dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, bubbles: true }));
    }, at);
    await page.clock.runFor(400);
    expect(await inked('.season-front', around)).toBeGreaterThan(100);
    await proof('where-she-taps');
    await page.clock.runFor(700);
    expect(await inked('.season-front', around), 'gone from her card within a second or so').toBe(0);

    const show = async function () {
      await page.evaluate(function () {
        window.fireworksDrawn = 0;
        window.drawPicture = window.drawPicture || CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function () {
          if (this.canvas.classList.contains('season-air')) window.fireworksDrawn += 1;
          return window.drawPicture.apply(this, arguments);
        };
      });
      await page.clock.runFor(5600);
      return page.evaluate(function () { return window.fireworksDrawn; });
    };
    const before = await show();
    await page.clock.setSystemTime(new Date('2026-12-31T23:59:59'));
    await page.clock.runFor(2500);
    const after = await show();
    await proof('midnight');
    expect(before, 'a few before midnight').toBeGreaterThan(0);
    expect(after, 'many more after it').toBeGreaterThan(before * 1.4);
  });

  test('at New Year no firework opens over a game she is playing', async ({ page }) => {
    await page.addInitScript(function () { localStorage.setItem('ariaWalkAvatar', 'girl'); });
    for (const name of ['walk', 'maze', 'fishing', 'animal-friends']) {
      await wear(page, name, 'new-year');
      await page.evaluate(function () {
        window.strokesInFront = 0;
        const stroke = CanvasRenderingContext2D.prototype.stroke;
        CanvasRenderingContext2D.prototype.stroke = function () {
          if (this.canvas.classList.contains('season-front')) window.strokesInFront += 1;
          return stroke.apply(this, arguments);
        };
        document.body.dispatchEvent(new PointerEvent('pointerdown', { clientX: 300, clientY: 300, bubbles: true }));
      });
      await page.clock.runFor(300);
      expect(await page.evaluate(function () { return strokesInFront; }), name).toBe(0);
    }
  });

  test('it comes and goes by the calendar', async ({ page }) => {
    for (const [day, season] of [
      ['2026-11-28', 'thanksgiving'], ['2026-11-29', 'christmas'], ['2026-12-30', 'christmas'], ['2026-12-31', 'new-year'], ['2027-01-01', 'new-year'], ['2027-01-02', 'christmas'], ['2027-01-05', 'christmas'], ['2027-01-06', null],
      ['2027-02-14', 'valentines'], ['2027-03-17', 'st-patricks'], ['2027-03-28', 'easter'], ['2027-07-04', 'fourth-of-july'], ['2027-10-31', 'halloween'],
      ['2027-12-30', 'christmas'], ['2027-12-31', 'new-year'], ['2028-01-01', 'new-year'], ['2028-01-02', 'christmas']
    ]) {
      await page.clock.setSystemTime(new Date(day + 'T12:00:00'));
      await page.goto('/index.html');
      expect(await page.locator('html').getAttribute('data-holiday'), day).toBe(season);
      await expect(page.locator('.season-front')).toHaveCount(season ? 1 : 0);
    }
  });

  test('sleigh bells ring over a happy sound at Christmas, and at no other time', { tag: '@core' }, async ({ page }) => {
    await page.addInitScript(function () {
      window.rung = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (at, from, seconds) {
        window.rung.push([this.buffer.duration, seconds]);
        return start.apply(this, arguments);
      };
    });
    const ring = async function (season) {
      const asked = [];
      const note = function (request) { if (request.url().includes('sleigh-bells')) asked.push(request.url()); };
      page.on('request', note);
      await wear(page, 'memory', season);
      await page.mouse.click(5, 300);
      await page.evaluate(function () { audio.playFanfare(); });
      if (season === 'christmas') await expect.poll(function () { return asked.length; }).toBe(1);
      await expect.poll(async function () {
        await page.evaluate(function () { audio.playFanfare(); });
        return season !== 'christmas' || await page.evaluate(function () { return rung.length > 0; });
      }).toBe(true);
      page.off('request', note);
      return { asked: asked.length, rung: await page.evaluate(function () { return rung; }) };
    };
    const christmas = await ring('christmas');
    expect(christmas.rung[0][0], 'the whole shake is there').toBeGreaterThan(1.5);
    expect(await ring('easter')).toEqual({ asked: 0, rung: [] });
  });
});
