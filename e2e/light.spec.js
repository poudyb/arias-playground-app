const { atEverySize, expect, standInVoice, test } = require('./play');

const AT = { Red: 355, Orange: 30, Yellow: 60, Green: 120, Turquoise: 180, Blue: 230, Purple: 275, Pink: 320 };

function wanted(page) {
  return page.locator('#wish').getAttribute('aria-label').then(function (label) { return label.split(' ')[1]; });
}

async function touchOnWheel(page, name) {
  const box = await page.locator('#wheel').boundingBox();
  const angle = AT[name] * Math.PI / 180;
  await page.mouse.click(box.x + box.width * (0.5 + Math.sin(angle) * 0.43), box.y + box.height * (0.5 - Math.cos(angle) * 0.43));
}

atEverySize(function (test) {
  test('light.html follows her finger, the presets and a tap on the bulb', { tag: '@core' }, async ({ page, open, press, proof, openFromHome }) => {
    await standInVoice(page, 300);
    await open('index.html');
    await openFromHome('light.html');
    await expect(page.locator('[data-mode="freeplay"].mode-btn'), 'she starts by playing with the light').toHaveClass(/active/);
    const bulb = page.locator('#bulb svg');
    const wheel = page.locator('#wheel');
    await press(wheel);
    await expect(bulb).toHaveCSS('color', 'rgb(255, 255, 255)');
    const box = await wheel.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, box.y - 4);
    await expect(bulb).toHaveCSS('color', 'rgb(255, 0, 0)');
    await page.mouse.move(x, box.y + box.height + 4);
    await expect(bulb).toHaveCSS('color', 'rgb(0, 255, 255)');
    await page.mouse.up();
    await page.mouse.move(x, y);
    await expect(bulb).toHaveCSS('color', 'rgb(0, 255, 255)');
    await press(page.getByRole('button', { name: 'Blue', exact: true }));
    await expect(bulb).toHaveCSS('color', 'rgb(0, 102, 255)');
    await proof('blue');
    await press(page.locator('#bulb'));
    await expect(page.getByRole('button', { name: 'Purple', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.setViewportSize({ width: 375, height: 547 });
    await press(page.getByRole('button', { name: 'Red', exact: true }));
    await expect(bulb).toHaveCSS('color', 'rgb(255, 0, 0)');
    await page.clock.runFor(600);
    await proof('phone');
    await press(page.locator('#link-home'));
    await expect(page.locator('#tile-light')).toBeVisible();
  });

  test('light.html shows one color, helps on request and deals the next match by itself', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await standInVoice(page, 300);
    await open('light.html');
    await press(page.locator('.mode-btn[data-mode="match"]'));
    const wish = page.locator('#wish');
    const name = await wanted(page);
    await expect(page.locator('#choices button:visible'), 'only the wheel makes the color').toHaveCount(0);
    await press(wish);
    await page.clock.runFor(400);
    expect(await page.evaluate(function () { return window.heard.texts; })).toContain('Make the light ' + name.toLowerCase() + '!');
    await page.setViewportSize({ width: 375, height: 547 });
    await page.clock.runFor(600);
    await proof('first-match');
    await touchOnWheel(page, name === 'Red' ? 'Green' : 'Red');
    await expect(wish).toHaveAttribute('aria-label', 'Match ' + name);
    await press(page.locator('#bulb'));
    await expect(page.locator('#guide')).toBeVisible();
    await proof('help');
    await touchOnWheel(page, name);
    await expect(page.locator('#app-main')).toHaveClass(/matched/);
    await expect(page.locator('#guide')).toBeHidden();
    await page.clock.runFor(250);
    await proof('lit');
    await page.clock.runFor(1600);
    await expect(wish).not.toHaveAttribute('aria-label', 'Match ' + name);
    await expect(page.locator('#app-main')).not.toHaveClass(/matched/);
  });

  test('light.html keeps six lights to play back and switches modes during a cheer', async ({ page, open, press, proof }) => {
    await standInVoice(page, 300);
    await open('light.html');
    await press(page.locator('.mode-btn[data-mode="match"]'));
    await touchOnWheel(page, await wanted(page));
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    await page.clock.runFor(2000);
    await expect(page.locator('#wish')).toBeHidden();
    await press(page.locator('#wheel'));
    for (const button of await page.locator('#choices button').all()) await press(button);
    await expect(page.locator('#strand button')).toHaveCount(6);
    await press(page.getByRole('button', { name: 'Recall Blue' }));
    await expect(page.locator('#bulb svg')).toHaveCSS('color', 'rgb(0, 102, 255)');
    await proof('saved-lights');
  });
});

test('light.html accepts a whole sweep as one try and works up to every color', async ({ page, open, proof }) => {
  await standInVoice(page, 300);
  await open('light.html');
  await page.locator('.mode-btn[data-mode="match"]').click();
  const seen = new Set();
  const wheel = page.locator('#wheel');
  const box = await wheel.boundingBox();
  let last = null;
  for (let i = 0; i < 16; i++) {
    const name = await wanted(page);
    expect(name, 'a new color each time').not.toBe(last);
    last = name;
    seen.add(name);
    const angle = AT[name] * Math.PI / 180;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + Math.sin(angle) * box.width * 0.43, y - Math.cos(angle) * box.height * 0.43, { steps: 5 });
    await expect(page.locator('#app-main')).toHaveClass(/close/);
    await expect(page.locator('#app-main')).not.toHaveClass(/matched/);
    await page.mouse.up();
    await expect(page.locator('#app-main')).toHaveClass(/matched/);
    await page.clock.runFor(1900);
  }
  expect(Array.from(seen).sort(), 'the harder ones come as she gets them').toEqual(Object.keys(AT).sort());
  await proof('every-color');
});
