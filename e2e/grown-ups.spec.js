const { atEverySize, drawLess, expect } = require('./play');

async function answer(page, press, right) {
  const sum = await page.locator('.grown-ups__sum').textContent();
  const [a, b] = sum.match(/\d+/g).map(Number);
  for (const digit of String(right ? a * b : a * b + 1)) {
    await press(page.locator('.grown-ups__key[data-key="' + digit + '"]'));
  }
  return sum;
}

const TUCK_IN_MS = 5000;
const LAST_ROUND_MS = 60000;

async function goHome(page, press) {
  await press(page.locator('#link-home'));
  await page.waitForURL('/index.html');
}

async function locked(page) {
  await expect(page.locator('#session-end-overlay')).toBeVisible();
  await expect(page.locator('#link-home')).toBeHidden();
}

async function runOutInMemory(page, openFromHome) {
  await drawLess(page);
  await page.locator('#play-limit').selectOption('custom');
  await page.locator('#custom-minutes').fill('1');
  await page.locator('#custom-minutes').dispatchEvent('change');
  await openFromHome('memory.html');
  await expect(page.locator('#play-timer')).toHaveText(/left$/);

  await page.clock.runFor(61000);
  await expect(page.locator('#play-timer')).toHaveText('Last one');
  await expect(page.locator('#session-end-overlay')).toBeHidden();
  await page.clock.runFor(LAST_ROUND_MS);
  await locked(page);
  await page.clock.runFor(TUCK_IN_MS);
  await expect(page.locator('#grown-ups')).toBeVisible();
  await expect(page.getByText('Back to home')).toHaveCount(0);
}

atEverySize(function (test) {
  test.beforeEach(async ({ page }) => { await page.goto('/index.html'); });

  test('when time runs out every page stays locked', async ({ page, openFromHome, press, proof }) => {
    const games = await page.locator('.game-tile').evaluateAll(function (links) {
      return links.map(function (link) { return link.getAttribute('href'); });
    });
    expect(games.length).toBeGreaterThan(10);
    await runOutInMemory(page, openFromHome);
    await proof('lock');

    await page.reload();
    await locked(page);
    await page.goto('/index.html');
    await locked(page);
    await proof('home-locked');
    for (const game of games) {
      await page.goto('/' + game);
      await locked(page);
    }
    const tab = await page.context().newPage();
    await tab.goto('/index.html');
    await locked(tab);
    await tab.close();
  });

  test('the grown-ups panel says how smoothly each game ran today', { tag: '@core' }, async ({ page, openFromHome, press, proof }) => {
    await runOutInMemory(page, openFromHome);
    await page.mouse.click(200, 60);
    await page.clock.runFor(600);
    await press(page.locator('#grown-ups'));
    if (page.viewportSize().height > 480) await expect(page.locator('.grown-ups__pace')).toContainText(/memory: \d+ a second, \d+% late, longest \d+ ms/);
    await proof('pace');
  });

  test('each wrong answer rests longer', async ({ page, openFromHome, press, proof }) => {
    await runOutInMemory(page, openFromHome);
    await press(page.locator('#grown-ups'));
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeVisible();
    await proof('grown-ups-question');

    const first = await answer(page, press, false);
    await expect(page.locator('.grown-ups__card')).toHaveClass(/is-wrong/);
    await expect(page.locator('.grown-ups__key').first()).toBeDisabled();
    await expect(page.locator('.grown-ups__rest')).toBeVisible();
    await proof('grown-ups-wrong');
    await page.clock.runFor(2000);
    await expect(page.locator('.grown-ups__card')).not.toHaveClass(/is-wrong/);
    await expect(page.locator('.grown-ups__sum')).not.toHaveText(first);
    await expect(page.locator('.grown-ups__answer')).toHaveText('?');

    const key = page.locator('.grown-ups__key').first();
    await answer(page, press, false);
    await press(page.getByRole('dialog').locator('.grown-ups__close'));
    await page.clock.runFor(1000);
    await press(page.locator('#grown-ups'));
    await expect(key).toBeDisabled();
    await page.clock.runFor(2000);
    await expect(key).toBeDisabled();
    await page.clock.runFor(1100);
    await expect(key).toBeEnabled();

    await answer(page, press, false);
    await page.clock.runFor(7000);
    await expect(key).toBeDisabled();
    await page.clock.runFor(1100);
    await expect(key).toBeEnabled();
  });

  test('a reload does not cut the rest short', async ({ page, openFromHome, press, proof }) => {
    await runOutInMemory(page, openFromHome);
    await press(page.locator('#grown-ups'));
    await answer(page, press, false);
    const key = page.locator('.grown-ups__key').first();
    await expect(key).toBeDisabled();
    await page.reload();
    await locked(page);
    await page.clock.runFor(1000);
    await press(page.locator('#grown-ups'));
    await expect(key).toBeDisabled();
    await proof('grown-ups-rest-after-reload');
    await page.clock.runFor(1100);
    await expect(key).toBeEnabled();
  });

  test('a grown-up unlocks it, and it stays unlocked', { tag: '@core' }, async ({ page, openFromHome, press, proof }) => {
    await runOutInMemory(page, openFromHome);
    await press(page.locator('#grown-ups'));
    await answer(page, press, true);
    await page.waitForURL('/index.html');
    await expect(page.locator('#session-end-overlay')).toBeHidden();
    await expect(page.locator('#play-limit')).toHaveValue('unlimited');
    await proof('home-unlocked');
    await openFromHome('memory.html');
    await page.clock.runFor(2000);
    await expect(page.locator('#play-timer')).toBeHidden();
    await expect(page.locator('#session-end-overlay')).toBeHidden();
  });

  test('the home page locks itself when time runs out there', async ({ page, openFromHome, press }) => {
    await page.locator('#play-limit').selectOption('custom');
    await page.locator('#custom-minutes').fill('1');
    await page.locator('#custom-minutes').dispatchEvent('change');
    await openFromHome('memory.html');
    await goHome(page, press);
    await expect(page.locator('#session-end-overlay')).toBeHidden();
    await page.clock.runFor(61000);
    await locked(page);
    await page.clock.runFor(TUCK_IN_MS);
    await press(page.locator('#grown-ups'));
    await answer(page, press, true);
    await expect(page.locator('#session-end-overlay')).toBeHidden();
    await expect(page.locator('#play-limit')).toHaveValue('unlimited');
  });

  test('a limit holds from the moment it is picked, before any game is opened', { tag: '@core' }, async ({ page }) => {
    const limit = page.locator('#play-limit');
    await limit.selectOption('5');
    await limit.selectOption('unlimited');
    await expect(page.getByRole('dialog', { name: 'For grown-ups' }), 'she cannot lift it').toBeVisible();
    await expect(limit).toHaveValue('5');
    await page.clock.runFor(301000);
    await locked(page);
  });

  test('a custom limit holds once its minutes are typed', async ({ page }) => {
    await page.locator('#play-limit').selectOption('custom');
    expect(await page.evaluate(function () { return readPlayDeadline(); }), 'still being typed').toBe(null);
    await page.locator('#custom-minutes').fill('30');
    await page.locator('#custom-minutes').dispatchEvent('change');
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeHidden();
    expect(await page.evaluate(function () { return readPlayDeadline().limitMinutes; })).toBe(30);
  });

  test('a running limit can be shortened freely, but lifting or lengthening it asks a grown-up', async ({ page, openFromHome, press, proof }) => {
    const limit = page.locator('#play-limit');
    await limit.selectOption('10');
    await openFromHome('memory.html');
    await goHome(page, press);

    await limit.selectOption('15');
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeVisible();
    await expect(limit).toHaveValue('10');
    await proof('limit-asks');
    await press(page.getByRole('dialog').locator('.grown-ups__close'));
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeHidden();
    await openFromHome('memory.html');
    await expect(page.locator('#play-timer')).toHaveText(/^(10:00|9:\d\d) left$/);
    await goHome(page, press);

    await limit.selectOption('5');
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeHidden();
    await openFromHome('memory.html');
    await expect(page.locator('#play-timer')).toHaveText(/^(5:00|4:\d\d) left$/);
    await goHome(page, press);

    await limit.selectOption('custom');
    await expect(page.locator('#custom-minutes')).toHaveValue('5');
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeHidden();
    await page.locator('#custom-minutes').fill('30');
    await page.locator('#custom-minutes').dispatchEvent('change');
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeVisible();
    await expect(limit).toHaveValue('5');
    await expect(page.locator('#custom-minutes')).toBeHidden();
    await press(page.getByRole('dialog').locator('.grown-ups__close'));

    await limit.selectOption('unlimited');
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeVisible();
    await answer(page, press, true);
    await expect(page.getByRole('dialog', { name: 'For grown-ups' })).toBeHidden();
    await expect(limit).toHaveValue('unlimited');
    await openFromHome('memory.html');
    await page.clock.runFor(2000);
    await expect(page.locator('#play-timer')).toBeHidden();
  });
});
