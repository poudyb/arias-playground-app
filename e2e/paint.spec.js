const { atEverySize, drawLess, playUntil, standInVoice, expect } = require('./play');

// The checks run without a graphics chip, so they start on the coarsest paint,
// the one an old iPad that can't keep up settles on, and draw one frame in two.
async function openPaint(page, open) {
  await page.evaluate(function () { localStorage.setItem('ariaPaintQuality', '3'); });
  await drawLess(page);
  await open('paint.html');
  await page.evaluate(function () { FLUID_SIZES[3].every = 2; });
  await page.locator('.mode-btn[data-mode="make"]').click();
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

async function roomAboveJar(page) {
  return page.locator('#paint-jar svg').evaluate(function (svg) {
    const tops = Array.from(svg.querySelectorAll('path')).map(function (glass) {
      const onScreen = glass.getScreenCTM();
      const steps = Array.from({ length: 41 }, function (_, i) { return glass.getPointAtLength(glass.getTotalLength() * i / 40).matrixTransform(onScreen).y; });
      return Math.min.apply(null, steps);
    });
    return Math.min.apply(null, tops) - document.querySelector('.paint-stage').getBoundingClientRect().top;
  });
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

async function middleOf(locator) {
  const box = await locator.boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
}

function touch(page, type, id, at) {
  return page.evaluate(function ([kind, pointerId, x, y]) {
    const under = document.elementFromPoint(x, y);
    under.dispatchEvent(new PointerEvent(kind, { pointerId: pointerId, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
  }, [type, id, at[0], at[1]]);
}

atEverySize(function (test) {
  test('Make It: the first thing she meets is two colors becoming a third, and it does not keep her waiting', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await standInVoice(page, 120);
    await openPaint(page, open);
    await page.clock.runFor(900);
    await expect(page).toHaveTitle(/Mix Colors/);
    await expect(page.locator('#wish-recipe .paint-sum__drop')).toHaveCount(2);
    await proof('recipe');
    const recipe = await page.evaluate(function () { return paintRecipe(goal); });
    for (const key of recipe) {
      await press(page.locator('.paint-shelf [data-paint="' + key + '"]'));
      await page.clock.runFor(120);
    }
    const hasLanded = function () { return poured.length === 2 && !!pour && pour.flow >= 1; };
    for (let i = 0; i < 100 && !await page.evaluate(hasLanded); i++) await page.clock.runFor(40);
    expect(await page.evaluate(hasLanded), 'the second paint lands').toBe(true);
    await page.clock.runFor(150);
    expect(await page.evaluate(function () { return spoon.self && unmixed < 1; }), 'the two colors start to turn as soon as the second one lands').toBe(true);
    await page.clock.runFor(650);
    await proof('swirling');
    await page.clock.runFor(1200);
    await expect(page.locator('#wish-thing')).toHaveClass(/is-painted/);
    const heard = await page.evaluate(function () { return heard.texts; });
    const made = await page.evaluate(function () { return goal.name; });
    const first = recipe[0][0].toUpperCase() + recipe[0].slice(1);
    expect(heard.slice(-3)).toEqual(recipe.concat(first + ' and ' + recipe[1] + ' make ' + made + '!'));
  });

  test('Make It: once only the wash button can help, it lights at once, and a pot answers every quick tap', async ({ page, open, press }) => {
    await standInVoice(page, 120);
    await openPaint(page, open);
    await page.clock.runFor(900);
    const wrong = await page.evaluate(function () { return PAINT_LEVELS[0].pots.find(function (key) { return !isPaintInRecipe(goal, key); }); });
    const pot = page.locator('.paint-shelf [data-paint="' + wrong + '"]');
    await press(pot);
    await page.clock.runFor(400);
    await page.evaluate(function () {
      while (waiting.length < MAX_WAITING_POURS) waiting.push({ paint: pour.paint, from: pour.from, fromEl: pour.fromEl });
      heard.texts.length = 0;
    });
    await press(pot);
    expect(await page.evaluate(function () { return heard.texts; }), 'a pot answers even when no more can wait').toEqual([wrong]);
    for (let i = 0; i < 60 && !await page.evaluate(function () { return !pour && !waiting.length && unmixed === 0 && bowl.total > 0; }); i++) await page.clock.runFor(200);
    await page.clock.runFor(1500);
    await expect(page.locator('#paint-wash')).toHaveClass(/hint-flash/);
    expect(await page.evaluate(function () { return heard.texts.slice(-1)[0]; })).toBe('Wash the bowl and try again!');
  });

  test('Every touch does something: a smeared tap, a resting thumb, the picture, the spoon and an empty well', async ({ page, open, press, proof }) => {
    await standInVoice(page, 120);
    await openPaint(page, open);
    await page.clock.runFor(900);
    await press(page.locator('#wish-thing svg'));
    const pot = await middleOf(page.locator('.paint-shelf [data-paint="red"]'));
    const other = await middleOf(page.locator('.paint-shelf [data-paint="yellow"]'));

    await touch(page, 'pointerdown', 1, pot);
    await touch(page, 'pointermove', 1, [pot[0] + 18, pot[1] - 12]);
    await page.clock.runFor(100);
    await touch(page, 'pointerup', 1, [pot[0] + 20, pot[1] - 14]);
    await page.clock.runFor(2200);
    expect(await page.evaluate(function () { return bowl.total; }), 'a tap that slides still pours').toBe(1);

    await touch(page, 'pointerdown', 2, pot);
    await touch(page, 'pointerdown', 3, other);
    await touch(page, 'pointerup', 3, other);
    await page.clock.runFor(900);
    expect(await page.evaluate(function () { return poured.slice(-1)[0]; }), 'a thumb resting on a pot blocks no other pot').toBe('yellow');
    await touch(page, 'pointercancel', 2, pot);

    await page.clock.runFor(700);
    await page.evaluate(function () { emptyNow(); heard.texts.length = 0; });
    await page.locator('#wish-thing svg').click();
    await expect(page.locator('#wish-thing')).toHaveClass(/is-poked/);
    expect(await page.evaluate(function () { return heard.texts; })).toEqual([await page.evaluate(function () { return 'Make ' + goal.name + '!'; })]);

    const thumb = await page.evaluate(function () { return [geo.x - geo.rx * 0.5 + geo.stage.left, geo.y + geo.stage.top]; });
    const tipAt = function () { return page.evaluate(function () { return spoon.tip.x; }); };
    await touch(page, 'pointerdown', 6, thumb);
    await page.clock.runFor(400);
    const byThumb = await tipAt();
    const handle = await page.evaluate(function () {
      const size = geo.unit * 340;
      return [spoon.tip.x + size * 0.4 + geo.stage.left, spoon.tip.y - size * 0.78 + geo.stage.top];
    });
    await touch(page, 'pointerdown', 7, handle);
    await touch(page, 'pointermove', 7, [handle[0] + 60, handle[1]]);
    await page.clock.runFor(400);
    expect(await tipAt(), 'the newest finger has the spoon, by its handle too').toBeGreaterThan(byThumb + 40);
    await touch(page, 'pointerup', 7, handle);
    await touch(page, 'pointerup', 6, thumb);

    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    await page.clock.runFor(300);
    await page.evaluate(function () { heard.texts.length = 0; });
    await press(page.locator('.paint-well[data-paint="green"]'));
    expect(await page.evaluate(function () { return heard.texts; })).toEqual(['Yellow and blue make green!']);
    expect(await page.evaluate(function () {
      return Array.from(document.querySelectorAll('.paint-shelf .hint-flash')).map(function (jar) { return jar.dataset.paint; });
    })).toEqual(['yellow', 'blue']);
    await proof('what-makes-green');
  });

  test('paint.html explains a mix, then shows the purple already in the bowl when she adds red', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await standInVoice(page, 120);
    await openPaint(page, open);
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    const red = page.locator('.paint-shelf [data-paint="red"]');
    await press(red);
    await press(page.locator('.paint-shelf [data-paint="blue"]'));
    await page.clock.runFor(6000);
    await expect(page.locator('#paint-name')).toHaveText('purple');
    expect(await page.evaluate(function () { return heard.texts.at(-1); })).toBe('Red and blue make purple!');
    await press(page.locator('.paint-well[data-paint="red-purple"]'));
    await expect(page.locator('#paint-name')).toHaveClass(/is-recipe/);
    await expect(page.locator('.paint-well[data-paint="purple"]')).toHaveClass(/hint-flash/);
    await expect(page.locator('#paint-name .paint-sum__drop')).toHaveCount(3);
    await proof('magenta-recipe');
    await press(red);
    await page.clock.runFor(5000);
    await expect(page.locator('#paint-name')).not.toHaveClass(/is-recipe/);
    await expect(page.locator('#paint-name')).toHaveText('magenta');
    expect(await page.evaluate(function () { return heard.texts.at(-1); })).toBe('Two scoops of purple and one scoop of red make magenta!');
    const drops = await page.locator('#paint-name .paint-sum__drop').evaluateAll(function (dots) {
      return dots.map(function (dot) { return dot.style.getPropertyValue('--drop'); });
    });
    expect(drops).toEqual(await page.evaluate(function () { return ['purple', 'purple', 'red'].map(function (key) { return mixHex(paintByKey(key).parts); }); }));
    await proof('magenta');
  });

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
    expect(await roomAboveJar(page), 'the whole jar shows while it pours').toBeGreaterThanOrEqual(0);
    await proof('pouring');
    await page.clock.runFor(700);
    await stir(page);
    await proof('stirring');
    await page.clock.runFor(1900);
    await expect(page.locator('#paint-name')).toHaveText('green');
    await expect(page.locator('#paint-name .paint-sum__drop')).toHaveCount(2);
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
    await page.clock.runFor(2500);
    await stir(page);
    await playUntil(page, function () { return locked; }, 4000);
    await expect(page.locator('#wish-thing')).toHaveClass(/is-painted/);
    await page.locator('#wish-thing').evaluate(function (el) {
      return Promise.all(el.getAnimations({ subtree: true }).map(function (stroke) { stroke.finish(); return stroke.finished; })).then(function () {});
    });
    await proof('painted');
    expect(await page.evaluate(function () { return ladder.getState().misses; })).toBe(1);
  });
});
