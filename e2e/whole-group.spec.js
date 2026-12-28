const { atEverySize, drawLess, expect } = require('./play');

atEverySize(function (test) {
  test('Clock: every digit gets its star when the board is done, the last one too', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await open('clock.html');
    await press(page.locator('.mode-btn[data-mode="match"]'));
    await page.clock.runFor(1500);
    const digits = await page.evaluate(function () {
      const now = new Date();
      const wanted = targetSegmentsForTime(get12Hour(now), now.getMinutes());
      const taps = [];
      document.querySelectorAll('.clock-face--manual .seg-hit').forEach(function (hit) {
        const name = hit.getAttribute('data-seg');
        const digit = hit.closest('svg');
        const slot = CLOCK_SLOTS[Array.from(new Set(Array.from(document.querySelectorAll('.clock-face--manual .seg-hit'), function (h) { return h.closest('svg'); }))).indexOf(digit)];
        if (digit.querySelector('.seg[data-seg="' + name + '"]').classList.contains('on') !== Array.from(wanted[slot]).includes(name)) taps.push(hit);
      });
      window.tapNext = function () {
        taps.shift().dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return taps.length;
      };
      return CLOCK_SLOTS.filter(function (slot) { return wanted[slot].length; }).length;
    });
    while (await page.evaluate(function () { return window.tapNext(); }) > 1);
    await page.clock.runFor(1200);
    await expect(page.locator('.digit-star')).toHaveCount(0);
    await page.evaluate(function () { window.tapNext(); });
    await expect(page.locator('.digit-star')).toHaveCount(digits);
    await page.clock.runFor(350);
    await proof('every-digit');
  });

  test('Same As: the picture and the one that matches it celebrate together', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await open('same-as.html');
    await page.clock.runFor(1500);
    const right = await page.evaluate(function () { return correctChoiceIdx; });
    await press(page.locator('.match-choice').nth(right));
    await expect(page.locator('.match-choice').nth(right)).toHaveClass(/\bpop\b/);
    await expect(page.locator('#ref-card')).toHaveClass(/\bpop\b/);
    const bursts = await page.evaluate(function () {
      const starts = Array.from(document.querySelectorAll('.confetti'), function (bit) { return [parseFloat(bit.style.left), parseFloat(bit.style.top)]; });
      return [refCard, CHOICES[correctChoiceIdx].btn].map(function (card) {
        const box = card.getBoundingClientRect();
        return starts.filter(function (at) { return Math.hypot(at[0] - box.left - box.width / 2, at[1] - box.top - box.height / 2) < 20; }).length;
      });
    });
    expect(bursts, 'confetti from the picture and from its match').toEqual([30, 30]);
    await page.clock.runFor(300);
    await proof('both');
    await page.clock.runFor(2500);
    await expect(page.locator('#ref-card')).not.toHaveClass(/\bpop\b/);
  });

  test('Fishing: when she has caught them all, every fish on the card gets confetti', async ({ page, open, proof }) => {
    await page.evaluate(function () { localStorage.setItem('ariaFishingLadder', JSON.stringify({ rung: 2, hits: 0, misses: 0 })); });
    await drawLess(page);
    await open('fishing.html');
    await page.clock.runFor(1800);
    const count = await page.evaluate(function () { return wish.count; });
    expect(count).toBeGreaterThan(1);
    for (let caught = 1; caught <= count; caught++) {
      await page.evaluate(function () { caughtRight(swimmers.find(function (s) { return s.look && matchesWish(s.look, wish) && !wish.got.includes(s.look); })); });
      if (caught < count) await expect(page.locator('.confetti')).toHaveCount(0);
    }
    const from = await page.evaluate(function () {
      const card = document.getElementById('wish-picture').getBoundingClientRect();
      const starts = Array.from(document.querySelectorAll('.confetti'), function (bit) { return bit.style.left; });
      return wish.got.map(function (_, i) {
        return starts.filter(function (left) { return Math.abs(parseFloat(left) - card.left - card.width * (i + 0.5) / wish.count) < 0.1; }).length;
      });
    });
    expect(from).toEqual(Array(count).fill(24));
    await page.clock.runFor(350);
    await proof('every-fish');
  });
});
