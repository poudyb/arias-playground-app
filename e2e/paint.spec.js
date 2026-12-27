const { atEverySize, drawLess, expect } = require('./play');

// The checks run without a graphics chip, so they start on the coarsest paint,
// the one an old iPad that can't keep up settles on, and draw one frame in two.
async function openPaint(page, open) {
  await page.evaluate(function () { localStorage.setItem('ariaPaintQuality', '3'); });
  await drawLess(page);
  await open('paint.html');
  await page.evaluate(function () { FLUID_SIZES[3].every = 2; });
}

// The colour on screen in the middle of the bowl, so a shader that draws nothing
// can't pass.
async function paintOnScreen(page) {
  const box = await page.locator('#paint-canvas').boundingBox();
  const shot = await page.screenshot({
    clip: { x: Math.round(box.x + box.width * 0.45), y: Math.round(box.y + box.height * 0.55), width: 6, height: 6 }, scale: 'css'
  });
  return page.evaluate(async function (data) {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 1, 1);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
  }, shot.toString('base64'));
}

async function stir(page) {
  const box = await page.locator('#paint-canvas').boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height * 0.5;
  await page.mouse.move(x + 60, y);
  await page.mouse.down();
  for (let i = 0; i < 24; i++) {
    await page.mouse.move(x + Math.cos(i * 0.7) * 80, y + Math.sin(i * 0.7) * 45);
    await page.clock.runFor(48);
  }
  await page.mouse.up();
}

atEverySize(function (test) {
  test('Free Play: yellow and blue swirl, turn green, and green joins the paint box', async ({ page, open, press, proof }) => {
    await openPaint(page, open);
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    await page.clock.runFor(300);
    const green = page.locator('.paint-well[data-paint="green"]');
    await expect(green).not.toHaveClass(/is-full/);
    await press(page.locator('.paint-shelf [data-paint="yellow"]'));
    await page.clock.runFor(1600);
    await press(page.locator('.paint-shelf [data-paint="blue"]'));
    await page.clock.runFor(1000);
    await proof('pouring');
    await page.clock.runFor(700);
    await stir(page);
    await proof('stirring');
    await page.clock.runFor(1900);
    await expect(page.locator('#paint-name')).toHaveText('green');
    await expect(page.locator('.paint-sum__drop')).toHaveCount(2);
    await page.clock.runFor(1000);
    await expect(green).toHaveClass(/is-full/);
    const [r, g, b] = await paintOnScreen(page);
    expect(g, 'green on screen, not ' + [r, g, b]).toBeGreaterThan(Math.max(r, b) + 30);
    await proof('mixed');
    await press(page.locator('#paint-wash'));
    await page.clock.runFor(1300);
    await expect(page.locator('#paint-wash')).toBeDisabled();
    await proof('washed');
  });

  test('Make It: a wrong paint gets no X, and the right mix paints the picture', async ({ page, open, press, proof }) => {
    // Played with WebGL switched off, as it is on a device that can't do it.
    await page.addInitScript(function () {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        return kind === 'webgl' ? null : real.call(this, kind, options);
      };
    });
    await drawLess(page);
    await open('paint.html');
    await press(page.locator('.mode-btn[data-mode="make"]'));
    await page.clock.runFor(500);
    await proof('asked');
    const pots = await page.evaluate(function () {
      const inIt = PIGMENT_KEYS.filter(function (key) { return isPaintInRecipe(goal, key); });
      return { right: inIt, wrong: PAINT_LEVELS[0].pots.find(function (key) { return inIt.indexOf(key) < 0; }) };
    });
    await press(page.locator('.paint-shelf [data-paint="' + pots.wrong + '"]'));
    await page.clock.runFor(1600);
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    await press(page.locator('#paint-wash'));
    await page.clock.runFor(1250);
    for (const key of pots.right) {
      await press(page.locator('.paint-shelf [data-paint="' + key + '"]'));
    }
    await page.clock.runFor(3100);
    await stir(page);
    await page.clock.runFor(900);
    await expect(page.locator('#wish-thing')).toHaveClass(/is-painted/);
    await page.clock.runFor(1600);
    await proof('painted');
    expect(await page.evaluate(function () { return ladder.getState().misses; })).toBe(1);
  });
});
