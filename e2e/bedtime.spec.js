const { atEverySize, drawLess, playUntil, standInVoice, expect } = require('./play');

const GOODNIGHT = 'All done! Bye-bye!';
const LAST_ROUND = 'Last one!';
const HUSH = 'Shh!';
const HEADS_UP = 'Almost all done!';

async function playFor(page, openFromHome, minutes) {
  await page.goto('/index.html');
  await page.locator('#play-limit').selectOption('custom');
  await page.locator('#custom-minutes').fill(String(minutes));
  await page.locator('#custom-minutes').dispatchEvent('change');
  await openFromHome('memory.html');
}

async function matchAPair(page, press) {
  const cards = page.locator('.memory-card:not(.is-matched)');
  const names = await cards.locator('.picture-card__name').allTextContents();
  const second = names.findIndex(function (name, i) { return names.indexOf(name) !== i; });
  await press(cards.nth(second));
  await press(cards.nth(names.indexOf(names[second])));
}

function said(page) {
  return page.evaluate(function () { return window.heard.texts; });
}

function tuckingIn(page) {
  return page.locator('#session-end-overlay').evaluate(function (overlay) { return overlay.classList.contains('is-tucking-in'); });
}

atEverySize(function (test) {
  test.beforeEach(async ({ page }) => {
    await drawLess(page);
    await standInVoice(page, 500);
    await page.evaluate(() => sessionStorage.setItem('ariaMemorySession:level', JSON.stringify({ level: 1 })));
  });

  test('the sleeping friends cover everything, and around New Year the countdown is still there', { tag: '@core' }, async ({ page, press, proof }) => {
    await page.evaluate(function () { localStorage.setItem('ariaPortalPlayTimer', JSON.stringify({ endsAt: Date.now() - 1000, limitMinutes: 2 })); });
    for (const name of ['index.html', 'dots.html']) {
      await page.goto('/' + name + '?season=new-year');
      await page.clock.runFor(6500);
      await expect.poll(function () {
        return page.evaluate(function () {
          return Array.from(document.body.querySelectorAll('main, .game-tile, canvas:not(.bedtime)')).filter(function (el) { return getComputedStyle(el).visibility !== 'hidden'; }).map(function (el) { return el.className || el.tagName; });
        });
      }, name + ' shows nothing behind them, even where the cover falls short').toEqual([]);
      await expect(page.locator('.bedtime-special')).toBeVisible();
      const [offer, card] = await Promise.all(['.bedtime-special', '.session-end-card'].map(function (part) { return page.locator(part).boundingBox(); }));
      expect(offer.x + offer.width / 2, 'on the left, where the home page has it').toBeLessThan(page.viewportSize().width / 2);
      expect(offer.y, 'and at the top').toBeLessThan(60);
      expect(offer.y + offer.height <= card.y || offer.x + offer.width <= card.x, 'clear of the words').toBe(true);
      await proof('countdown-at-bedtime-' + name.slice(0, 4));
    }
    await press(page.locator('.bedtime-special'));
    await expect(page).toHaveURL(/countdown\.html/);
    await page.goto('/index.html?season=christmas');
    await expect(page.locator('body'), 'time is still up when she comes back').toHaveClass(/session-ended/);
  });

  test('time running out lets her finish her round, then the friends yawn, get tucked in and fall asleep', async ({ page, openFromHome, press, proof }) => {
    await playFor(page, openFromHome, 2);
    await page.clock.runFor(1000);
    await matchAPair(page, press);

    await page.clock.runFor(60000);
    const peek = page.locator('.bedtime-peek');
    await expect(peek).toBeVisible();
    await page.clock.runFor(1500);
    expect(await said(page)).toContain(HEADS_UP);
    await proof('heads-up');
    const flipped = await page.locator('.memory-card.is-flipped').count();
    await press(peek);
    await page.clock.runFor(400);
    expect((await said(page)).filter(function (line) { return line === HEADS_UP; }), 'it answers her').toHaveLength(2);
    expect(await page.locator('.memory-card.is-flipped').count(), 'and no card behind it turns over').toBe(flipped);
    await proof('heads-up-touched');
    await page.clock.runFor(2600);
    await expect(peek).toHaveCount(0);

    await page.clock.runFor(56000);
    await expect(page.locator('#play-timer')).toHaveText('Last one');
    await expect(page.locator('#session-end-overlay')).toBeHidden();
    await expect(page.locator('.bedtime-peek')).toHaveCount(0);
    await page.clock.runFor(1500);
    const timesSaid = async function () { return (await said(page)).filter(function (line) { return line === LAST_ROUND; }).length; };
    expect(await timesSaid(), 'the voice says it is the last one, once').toBe(1);
    await proof('last-round');
    await page.locator('#play-timer').dispatchEvent('pointerdown');
    await page.clock.runFor(700);
    expect(await timesSaid(), 'and says it again when she touches it').toBe(2);

    await page.clock.runFor(20000);
    await expect(page.locator('#session-end-overlay')).toBeHidden();
    let pairs = await page.locator('.memory-card:not(.is-matched)').count() / 2;
    expect(pairs, 'there is more than one pair left to find').toBeGreaterThan(1);
    for (; pairs > 0; pairs--) {
      await page.clock.runFor(30000);
      await expect(page.locator('#session-end-overlay'), 'she finishes her board').toBeHidden();
      await matchAPair(page, press);
      await page.clock.runFor(2500);
    }
    await playUntil(page, function () { return document.querySelector('#session-end-overlay').classList.contains('is-tucking-in'); }, 4000);
    await expect(page.locator('#session-end-overlay')).toBeVisible();
    await page.clock.runFor(1800);
    await expect(page.locator('.bedtime')).toHaveCSS('opacity', '1');
    await proof('yawning');
    await page.clock.runFor(1600);
    await proof('tucked-in');
    await page.clock.runFor(1800);
    expect(await tuckingIn(page)).toBe(false);
    await expect(page.locator('#grown-ups')).toBeVisible();
    const words = await said(page);
    expect(words).toContain(GOODNIGHT);
    await expect(page.locator('.session-end-card')).toHaveCSS('opacity', '1');
    await proof('asleep');

    const scene = await page.locator('.bedtime').boundingBox();
    await page.mouse.click(scene.x + 20, scene.y + scene.height - 20);
    await page.clock.runFor(300);
    expect(await said(page)).toContain(HUSH);
    await proof('stirring');

    await page.reload();
    expect(await tuckingIn(page)).toBe(false);
    await expect(page.locator('#grown-ups')).toBeVisible();
    await page.clock.runFor(6000);
    expect(await said(page)).not.toContain(GOODNIGHT);
    await expect(page.locator('.bedtime-peek')).toHaveCount(0);
    await proof('asleep-after-reload');
  });

  test('a last round she walks away from ends a minute after her last touch, and a one-minute limit gets no heads-up', { tag: '@core' }, async ({ page, openFromHome, press }) => {
    await playFor(page, openFromHome, 1);
    await page.clock.runFor(30000);
    await expect(page.locator('.bedtime-peek')).toHaveCount(0);
    await page.clock.runFor(31000);
    await expect(page.locator('#play-timer')).toHaveText('Last one');
    await page.clock.runFor(50000);
    await press(page.locator('.memory-card').first());
    await page.clock.runFor(58000);
    await expect(page.locator('#session-end-overlay')).toBeHidden();
    await page.clock.runFor(3000);
    await expect(page.locator('#session-end-overlay')).toBeVisible();
    expect(await said(page)).not.toContain(HEADS_UP);
  });
});
