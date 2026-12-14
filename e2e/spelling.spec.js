const { test, expect } = require('./play');

test.beforeEach(async ({ page, press }) => {
  await press(page.locator('a[href="spelling.html"]'));
});

async function expectWholeKeyboard(page) {
  const keys = page.locator('#keyboard .key');
  await expect(keys).toHaveCount(26);
  for (const key of await keys.all()) {
    await expect(key).toBeInViewport({ ratio: 0.99 });
  }
}

test('Free Play: she builds a word from the on-screen keys', async ({ page, press, proof }) => {
  await expectWholeKeyboard(page);
  await proof('1-keyboard');
  for (let i = 0; i < 3; i++) {
    await press(page.locator('#keyboard .key:not(.disabled)').first());
    await expect(page.locator('#spell-slots .filled')).toHaveCount(i + 1);
  }
  await expect(page.locator('#spell-picture')).toHaveClass(/is-visible/);
  await expect(page.locator('#spell-img')).not.toHaveJSProperty('naturalWidth', 0);
  await proof('2-word-and-picture');
});

test('Spell It: the next letter glows and she finishes the word', async ({ page, press, proof }) => {
  await press(page.getByRole('button', { name: 'Spell It' }));
  await expectWholeKeyboard(page);
  await proof('1-keyboard');
  for (let i = 0; i < 3; i++) {
    const letter = await page.locator('#spell-slots .ghost').textContent();
    const glowing = page.locator('#keyboard .next-key');
    await expect(glowing).toHaveText(letter);
    await press(glowing, { force: true });
    await expect(page.locator('#spell-slots .filled')).toHaveCount(i + 1);
  }
  await expect(page.locator('.confetti').first()).toBeAttached();
  await proof('2-celebration');
});
