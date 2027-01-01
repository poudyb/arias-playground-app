const { atEverySize, expect, standInVoice } = require('./play');

atEverySize(function (test) {
  test('light.html follows her finger, the presets and a tap on the bulb', { tag: '@core' }, async ({ page, open, press, proof, openFromHome }) => {
    await standInVoice(page, 300);
    await open('index.html');
    await openFromHome('light.html');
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
    await press(page.getByRole('button', { name: 'Blue' }));
    await expect(bulb).toHaveCSS('color', 'rgb(0, 102, 255)');
    await proof('blue');
    await press(page.locator('#bulb'));
    await expect(page.getByRole('button', { name: 'Purple' })).toHaveAttribute('aria-pressed', 'true');
    await page.setViewportSize({ width: 375, height: 547 });
    await press(page.getByRole('button', { name: 'Red' }));
    await expect(bulb).toHaveCSS('color', 'rgb(255, 0, 0)');
    await proof('phone');
    await press(page.locator('#link-home'));
    await expect(page.locator('#tile-light')).toBeVisible();
  });
});
