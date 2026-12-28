const { atEverySize, expect } = require('./play');

async function hands(page) {
  const wire = await page.context().newCDPSession(page);
  const send = function (type, touchPoints) { return wire.send('Input.dispatchTouchEvent', { type: type, touchPoints: touchPoints }); };
  const down = [];
  return {
    press: async function (finger) {
      down.push(finger);
      await send('touchStart', down);
    },
    lift: async function (finger) {
      down.splice(down.indexOf(finger), 1);
      await send('touchEnd', down.length ? [finger] : []);
    }
  };
}

async function middleOf(locator, id) {
  const box = await locator.boundingBox();
  return { id: id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function countClicks(page) {
  await page.evaluate(function () {
    window.clicked = [];
    document.addEventListener('click', function (event) {
      const button = event.target.closest('button');
      window.clicked.push(button ? button.dataset.action || button.dataset.mode : 'elsewhere');
    }, true);
  });
  return function () { return page.evaluate(function () { return window.clicked; }); };
}

atEverySize(function (test) {
  test('a thumb resting on the screen never blocks a button', { tag: ['@two-fingers', '@core'] }, async ({ page, open, press }) => {
    await open('walk.html');
    await press(page.locator('.who-card').first());
    await page.clock.runFor(1500);
    const clicks = await countClicks(page);
    const fingers = await hands(page);
    const thumb = { id: 1, x: 6, y: page.viewportSize().height / 2 };
    const right = await middleOf(page.locator('.walk-btn[data-action="right"]'), 2);

    await fingers.press(thumb);
    await fingers.press(right);
    await fingers.lift(right);
    await expect.poll(clicks).toEqual(['right']);
    await page.clock.runFor(1000);
    await fingers.press(right);
    await fingers.lift(right);
    await expect.poll(clicks).toEqual(['right', 'right']);
    await fingers.lift(thumb);
    await page.clock.runFor(1000);
    expect(await clicks(), 'the thumb itself presses nothing when it lifts').toEqual(['right', 'right']);

    await fingers.press(right);
    await fingers.lift(right);
    await expect.poll(clicks).toEqual(['right', 'right', 'right']);
  });
});
