const { SIZES, test, expect } = require('./play');

test.use(SIZES['ipad-landscape']);

function middle(box) { return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; }

async function tab(page, mode) { return middle(await page.locator('.mode-btn[data-mode="' + mode + '"]').boundingBox()); }

async function pill(page) { return middle(await page.locator('.mode-thumb').boundingBox()); }

test('The mode slider follows a tap and a drag, and lands on a mode', { tag: '@core' }, async ({ page, open, press, proof }) => {
  await open('shapes.html');
  await page.clock.runFor(1000);
  await press(page.locator('.mode-btn[data-mode="sort"]'));
  await expect(page.locator('.mode-btn.active')).toHaveAttribute('data-mode', 'sort');

  const from = await tab(page, 'sort');
  const to = await tab(page, 'hunt');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect(page.locator('.mode-btn.is-under')).toHaveAttribute('data-mode', 'hunt');
  await expect(page.locator('.mode-btn.active'), 'nothing changes until she lets go').toHaveAttribute('data-mode', 'sort');
  await proof('sliding');
  await page.mouse.up();
  await expect(page.locator('.mode-btn.active')).toHaveAttribute('data-mode', 'hunt');
  await expect.poll(async function () { return Math.abs((await pill(page)).x - to.x); }).toBeLessThan(3);
  await proof('landed');
});

test('A nudge too small to be a drag leaves the mode alone', async ({ page, open }) => {
  await open('clock.html');
  await page.clock.runFor(1000);
  const mode = await page.locator('.mode-btn.active').getAttribute('data-mode');
  const at = await tab(page, mode);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 5, at.y);
  await page.mouse.up();
  await expect(page.locator('.mode-btn.active')).toHaveAttribute('data-mode', mode);
});
