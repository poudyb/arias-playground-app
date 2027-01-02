const { atEverySize, expect } = require('./play');

async function answerWhenTold(page) {
  const asked = [];
  let waiting = [];
  await page.route('**/*.html', async function (route) {
    asked.push(new URL(route.request().url()).pathname);
    await new Promise(function (go) { waiting.push(go); });
    await route.continue().catch(function () {});
  });
  const answer = function () {
    waiting.forEach(function (go) { go(); });
    waiting = [];
  };
  return { asked, answer };
}

atEverySize(function (test) {
  test.beforeEach(async ({ page }) => { await page.goto('/index.html'); });

  test('tapping over and over on a slow connection still opens the game, and home again', async ({ page, hasTouch }) => {
    const { asked, answer } = await answerWhenTold(page);
    const middle = async function (locator) {
      await locator.scrollIntoViewIfNeeded();
      const box = await locator.boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    };
    const tapAt = function (at) { return hasTouch ? page.touchscreen.tap(at[0], at[1]) : page.mouse.click(at[0], at[1]); };
    const pester = async function (at) {
      const before = asked.length;
      await tapAt(at);
      await expect.poll(function () { return asked.length; }).toBe(before + 1);
      for (let i = 0; i < 4; i++) await tapAt(at);
    };

    const letters = await middle(page.locator('a[href="alphabet.html"]'));
    const numbers = await middle(page.locator('a[href="numbers.html"]'));
    await page.evaluate(function () {
      new MutationObserver(function () {
        const opening = document.querySelector('.is-opening');
        if (opening) sessionStorage.setItem('sawOpening', opening.getAttribute('href'));
      }).observe(document.body, { subtree: true, attributeFilter: ['class'] });
    });
    await pester(letters);
    await tapAt(numbers);
    answer();
    await page.waitForURL('/alphabet.html');
    expect(await page.evaluate(function () { return sessionStorage.getItem('sawOpening'); })).toBe('alphabet.html');
    expect(asked).toEqual(['/alphabet.html']);

    await pester(await middle(page.locator('.home-btn')));
    answer();
    await page.waitForURL('/index.html');
    expect(asked).toEqual(['/alphabet.html', '/index.html']);
    await expect(page.locator('.is-opening')).toHaveCount(0);
  });

  test('every game shows at once, with nothing to scroll', async ({ page, proof }) => {
    const biggestIpad = { width: 1024, height: 1292 };
    for (const [season, size] of [['christmas', page.viewportSize()], ['none', page.viewportSize()], ['none', biggestIpad]]) {
      await page.setViewportSize(size);
      await page.goto('/index.html?season=' + season);
      await page.clock.runFor(1500);
      const seen = await page.evaluate(function () {
        const cards = Array.from(document.querySelectorAll('.game-tile'));
        const spills = function (card) {
          const edge = card.getBoundingClientRect();
          return Array.from(card.children).some(function (part) {
            const box = part.getBoundingClientRect();
            return part.scrollWidth > part.clientWidth + 1 || parseFloat(getComputedStyle(part).fontSize) > part.clientHeight || box.top < edge.top || box.bottom > edge.bottom;
          });
        };
        return {
          offScreen: cards.filter(function (card) {
            const box = card.getBoundingClientRect();
            return box.top < 0 || box.left < 0 || box.right > innerWidth || box.bottom > innerHeight;
          }).map(function (card) { return card.id; }),
          spilling: cards.filter(spills).map(function (card) { return card.id; }),
          shortest: Math.min.apply(null, cards.map(function (card) { return card.offsetHeight; })),
          scrolls: document.documentElement.scrollHeight > innerHeight
        };
      });
      expect(seen.offScreen, 'games she would have to scroll to').toEqual([]);
      expect(seen.spilling, 'pictures or names that do not fit their card').toEqual([]);
      expect(seen.shortest, 'height of the smallest card').toBeGreaterThan(88);
      expect(seen.scrolls).toBe(false);
      await proof('all-games-' + season + '-' + size.width);
    }
  });

  test('games of a kind sit together, each kind on its own panel', async ({ page, proof }) => {
    await page.goto('/index.html');
    const groups = await page.locator('.game-grid').evaluateAll(function (grids) {
      return grids.map(function (grid) {
        const box = grid.getBoundingClientRect();
        const inside = Array.from(grid.children).every(function (card) {
          const at = card.getBoundingClientRect();
          return at.top >= box.top && at.bottom <= box.bottom && at.left >= box.left && at.right <= box.right;
        });
        return { top: box.top, bottom: box.bottom, games: grid.children.length, inside: inside };
      });
    });
    expect(groups.map(function (group) { return group.games; })).toEqual([5, 5, 5, 5]);
    groups.forEach(function (group, i) {
      expect(group.inside, 'group ' + i + ' holds its cards').toBe(true);
      if (i) expect(group.top, 'a gap above group ' + i).toBeGreaterThan(groups[i - 1].bottom);
    });
    await proof('groups');
  });

  test('every game is there before any script has loaded', { tag: '@core' }, async ({ page, proof }) => {
    await page.route('**/*.js', function (route) { return route.fulfill({ contentType: 'text/javascript', body: '' }); });
    await page.goto('/index.html');
    const cards = page.locator('.game-tile');
    expect(await cards.count()).toBeGreaterThanOrEqual(18);
    for (const card of await cards.all()) await expect(card).toBeInViewport({ ratio: 1 });
    await proof('no-scripts');
    await cards.first().click();
    await page.waitForURL('/alphabet.html');
  });

  test('Safari on a touch screen shows a grown-up how to add it to the home screen', async ({ page, press, hasTouch, proof }) => {
    const add = page.locator('#add-app');
    const steps = page.locator('#add-app-steps');
    await page.addInitScript(function () { Object.defineProperty(navigator, 'standalone', { value: sessionStorage.fromHomeScreen === 'yes' }); });
    await page.goto('/index.html');
    await expect(add).toBeVisible({ visible: hasTouch });
    if (!hasTouch) return;
    expect(await page.evaluate(function () { return document.documentElement.scrollHeight <= innerHeight; })).toBe(true);
    await press(add);
    await expect(steps).toBeVisible();
    await proof('add-to-home-screen');
    await press(steps.locator('.grown-ups__close'));
    await expect(steps).toBeHidden();
    await press(add);
    await press(steps, { position: { x: 20, y: 300 } });
    await expect(steps).toBeHidden();
    await page.evaluate(function () { sessionStorage.fromHomeScreen = 'yes'; });
    await page.reload();
    await expect(add).toBeHidden();
  });

  for (const fromHomeScreen of [true, false]) {
    test(fromHomeScreen ? 'opened from the home screen, it asks the iPad to keep her levels and the saved copy' : 'opened in Safari, it asks the iPad to keep nothing', async ({ page }) => {
      await page.addInitScript(function (standalone) {
        window.asked = 0;
        Object.defineProperty(navigator, 'standalone', { value: standalone });
        StorageManager.prototype.persist = function () {
          window.asked += 1;
          return Promise.resolve(true);
        };
      }, fromHomeScreen);
      await page.goto('/index.html');
      expect(await page.evaluate(function () { return window.asked; })).toBe(fromHomeScreen ? 1 : 0);
    });
  }

  test('the snow waits while the home page scrolls in a window too small for it', async ({ page, proof }) => {
    await page.setViewportSize({ width: 260, height: 300 });
    await page.goto('/index.html?season=christmas');
    await page.clock.runFor(1500);
    await page.evaluate(function () {
      window.drawn = 0;
      const front = document.querySelector('.season-front').getContext('2d');
      const clear = front.clearRect;
      front.clearRect = function () {
        window.drawn += 1;
        return clear.apply(front, arguments);
      };
    });
    const drawnOver = async function (frames, scrolledEach) {
      const nextFrame = async function () {
        await page.evaluate(function (by) { window.scrollBy(0, by); }, scrolledEach);
        await page.clock.runFor(17);
      };
      await nextFrame();
      const before = await page.evaluate(function () { return window.drawn; });
      for (let i = 0; i < frames; i++) await nextFrame();
      return await page.evaluate(function () { return window.drawn; }) - before;
    };
    expect(await drawnOver(20, 6), 'frames of snow drawn while scrolling').toBe(0);
    expect(await page.evaluate(function () { return window.scrollY; })).toBeGreaterThan(60);
    expect(await drawnOver(20, 0), 'frames of snow once it rests').toBeGreaterThan(5);
    await proof('scrolled');
  });
});
