const { atEverySize, playUntil, expect } = require('./play');

atEverySize(function (test) {
  test('a blind visible start misses, then the revealed card stays put', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await page.evaluate(() => sessionStorage.setItem('ariaMemorySession:level', JSON.stringify({ level: 2 })));
    await open('memory.html');
    const cards = page.locator('.memory-card');
    await expect(cards).toHaveCount(6);
    const names = cards.locator('.picture-card__name');
    const before = await names.allTextContents();
    const shown = await cards.evaluateAll(nodes => nodes.map(node => node.classList.contains('is-flipped')));
    const first = shown.indexOf(true);
    // Deliberately pick the position that would have won on a fixed board.
    const guess = before.findIndex((name, i) => !shown[i] && name === before[first]);
    await press(cards.nth(first));
    await expect(cards.nth(first)).toHaveClass(/shake/);
    await press(cards.nth(guess));
    const after = await names.allTextContents();
    expect(after[guess]).not.toBe(before[first]);
    expect([...after].sort()).toEqual([...before].sort());
    shown.forEach((up, i) => { if (up) expect(after[i]).toBe(before[i]); });
    await expect(cards.nth(guess)).toHaveAttribute('aria-label', after[guess] + ', face up');
    await page.clock.runFor(1550);
    await expect(page.locator('.celebration-emoji')).toHaveText('❌');
    await proof('blind-guess');
    await page.clock.runFor(1800);

    const partner = after.findIndex((name, i) => shown[i] && name === after[guess]);
    await press(cards.nth(partner));
    await expect(cards.nth(partner)).not.toHaveClass(/shake/);
    await press(cards.nth(guess));
    await playUntil(page, function () { return document.querySelectorAll('.memory-card.is-matched').length === 2; }, 2400);
    expect(await names.allTextContents()).toEqual(after);
  });
});
