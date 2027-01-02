const { atEverySize, standInVoice, expect } = require('./play');

function said(page) {
  return page.evaluate(function () { return window.heard.texts.filter(function (text) { return text.trim(); }); });
}

function round(page) {
  return page.evaluate(function () {
    return { answer: wanted.name, asked: oppositeOf(wanted).name };
  });
}

atEverySize(function (test) {
  test('Quiz shows a picture, asks for its opposite and puts her answer beside it', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await standInVoice(page, 400);
    await open('opposites.html');
    const ask = page.locator('#opposite-ask');
    await press(ask);
    await page.clock.runFor(1500);
    const { answer, asked } = await round(page);
    expect((await said(page)).pop()).toBe('Find the opposite of ' + asked.toLowerCase() + '!');
    await expect(page.locator('.opposite-tile[aria-label="' + asked + '"]')).toBeHidden();
    await proof('opposites-quiz');
    await expect(page.locator('.opposite-tile:visible')).toHaveCount(2);

    const wrong = page.locator('.opposite-tile:visible:not([aria-label="' + answer + '"])').first();
    await press(wrong);
    await expect(page.locator('#opposite-answer svg')).toHaveCount(0);
    await page.clock.runFor(3000);

    await press(page.locator('.opposite-tile[aria-label="' + answer + '"]'));
    await page.clock.runFor(600);
    await expect(page.locator('#opposite-answer svg')).toBeVisible();
    expect((await said(page)).pop()).toBe(answer);
    await proof('opposites-answered');

    await page.clock.runFor(2500);
    expect((await round(page)).answer).not.toBe(answer);
    await expect(page.locator('#opposite-answer svg')).toHaveCount(0);
  });

  test('Chase shows what to find the opposite of, and nothing flies under it', async ({ page, open, press, proof }) => {
    await standInVoice(page, 400);
    await open('opposites.html');
    await press(page.locator('.mode-btn[data-mode="chase"]'));
    for (let turn = 0; turn < 4; turn += 1) {
      await page.clock.runFor(1500);
      const { answer, asked } = await round(page);
      expect((await said(page)).pop()).toBe('Find the opposite of ' + asked.toLowerCase() + '!');
      await expect(page.locator('.chase-opposite[aria-label="' + asked + '"]')).toHaveCount(0);
      await expect(page.locator('.chase-opposite[aria-label="' + answer + '"]')).toHaveCount(1);
      for (let look = 0; look < 6; look += 1) {
        await page.clock.runFor(400);
        const strays = await page.evaluate(function () {
          const line = document.getElementById('opposite-ask').getBoundingClientRect().bottom;
          return Array.from(document.querySelectorAll('.chase-opposite')).filter(function (el) {
            const box = el.getBoundingClientRect();
            return box.top < line || box.left < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1;
          }).map(function (el) { return el.getAttribute('aria-label'); });
        });
        expect(strays).toEqual([]);
      }
      if (turn === 0) await proof('opposites-chase');
      await page.locator('.chase-opposite[aria-label="' + answer + '"]').evaluate(function (el) {
        const box = el.getBoundingClientRect();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
      });
      await page.clock.runFor(500);
      await expect(page.locator('#opposite-answer svg')).toBeVisible();
      await page.clock.runFor(1600);
    }
  });

  test('Free Play names what she touched, then its opposite', async ({ page, open, press, proof }) => {
    await standInVoice(page, 400);
    await open('opposites.html');
    await press(page.locator('.mode-btn[data-mode="freeplay"]'));
    await expect(page.locator('#opposite-ask')).toBeHidden();
    await expect(page.locator('.opposite-tile:visible')).toHaveCount(await page.evaluate(function () { return OPPOSITES.length; }));
    await press(page.locator('.opposite-tile[aria-label="Hot"]'));
    await page.clock.runFor(700);
    await expect(page.locator('.opposite-tile[aria-label="Cold"]')).toHaveClass(/pop/);
    await proof('opposites-free-play');
    await page.clock.runFor(1000);
    expect((await said(page)).slice(-2)).toEqual(['Hot', 'Cold']);
  });
});

const { test } = require('./play');

test('opposites.html adds choices between rounds, keeps the same choices on return and eases back after misses', async ({ page, open, press, proof }) => {
  await standInVoice(page, 300);
  await open('opposites.html');
  const cards = page.locator('.opposite-tile:visible');
  const seen = new Set();
  for (const count of [2, 2, 2, 3, 3, 3, 4, 4, 4, 6, 6, 6]) {
    const { answer, asked } = await round(page);
    expect(seen.has(asked)).toBe(false);
    seen.add(asked);
    await expect(cards).toHaveCount(count);
    const names = await cards.evaluateAll(function (buttons) { return buttons.map(function (button) { return button.getAttribute('aria-label'); }); });
    expect(names).toContain(answer);
    expect(names).not.toContain(asked);
    if (seen.size === 1) {
      await press(page.locator('[data-mode="freeplay"]'));
      await press(page.locator('[data-mode="quiz"]'));
      await expect(cards).toHaveCount(count);
      for (const name of names) await expect(page.locator('.opposite-tile[aria-label="' + name + '"]')).toBeVisible();
    }
    if (count === 6) {
      await press(page.locator('.opposite-tile:visible:not([aria-label="' + answer + '"])').first());
      await page.clock.runFor(3000);
    }
    await press(page.locator('.opposite-tile[aria-label="' + answer + '"]'));
    await expect(cards).toHaveCount(count);
    await page.clock.runFor(2100);
  }
  await expect(cards).toHaveCount(4);
  await proof('back-to-four');
});
