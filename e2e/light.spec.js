const { atEverySize, expect, standInVoice, test } = require('./play');

atEverySize(function (test) {
  test('light.html follows her finger, the presets and a tap on the bulb', { tag: '@core' }, async ({ page, open, press, proof, openFromHome }) => {
    await standInVoice(page, 300);
    await open('index.html');
    await openFromHome('light.html');
    await press(page.locator('[data-mode="freeplay"].mode-btn'));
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
    const wish = page.locator('#wish');
    const name = (await wish.getAttribute('aria-label')).split(' ')[1];
    const right = page.locator('#choices [aria-label="' + name + '"]');
    await expect(page.locator('#choices button:visible')).toHaveCount(3);
    await press(wish);
    await page.clock.runFor(400);
    expect(await page.evaluate(function () { return window.heard.texts; })).toContain('Make the light ' + name.toLowerCase() + '!');
    await page.setViewportSize({ width: 375, height: 547 });
    await page.clock.runFor(600);
    await proof('first-match');
    await press(page.locator('#choices button:visible:not([aria-label="' + name + '"])').first());
    await expect(wish).toHaveAttribute('aria-label', 'Match ' + name);
    await press(page.locator('#bulb'));
    await expect(right).toHaveClass(/hint-flash/);
    await expect(page.locator('#guide')).toBeVisible();
    await proof('help');
    await press(right);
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
    const name = (await page.locator('#wish').getAttribute('aria-label')).split(' ')[1];
    await press(page.locator('#choices [aria-label="' + name + '"]'));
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

test('light.html accepts a whole sweep as one try and works through every color before repeating', async ({ page, open, proof }) => {
  await standInVoice(page, 300);
  await open('light.html');
  const seen = new Set();
  const wheel = page.locator('#wheel');
  const box = await wheel.boundingBox();
  for (const count of [3, 3, 3, 4, 4, 4, 6]) {
    const name = (await page.locator('#wish').getAttribute('aria-label')).split(' ')[1];
    if (seen.size < 6) expect(seen.has(name)).toBe(false);
    seen.add(name);
    await expect(page.locator('#choices button:visible')).toHaveCount(count);
    const angle = { Red: 355, Orange: 30, Yellow: 60, Green: 120, Blue: 230, Purple: 275 }[name] * Math.PI / 180;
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
  await proof('all-six');
});
