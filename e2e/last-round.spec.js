const { atEverySize, drawLess, playUntil, standInVoice, expect } = require('./play');

const FINISHES = [
  ['alphabet.html', 'quiz', function () { finish.rightTile(); }],
  ['numbers.html', 'quiz', function () { finish.rightTile(); }],
  ['colors.html', 'quiz', function () { finish.rightTile(); }],
  ['animals.html', 'quiz', function () { finish.rightTile(); }],
  ['shapes.html', 'quiz', function () { finish.rightTile(); }],
  ['opposites.html', 'quiz', function () { finish.rightTile(); }],
  ['alphabet.html', 'chase', function () { finish.chaseEach(); }],
  ['numbers.html', 'chase', function () { finish.chaseEach(); }],
  ['colors.html', 'chase', function () { finish.chaseEach(); }],
  ['animals.html', 'chase', function () { finish.chaseEach(); }],
  ['shapes.html', 'chase', function () { finish.chaseEach(); }],
  ['opposites.html', 'chase', function () { finish.chaseEach(); }],
  ['shapes.html', 'sort', function () { sortBlocks.forEach(function (block) { seatSortBlock(block, block.hole); }); sortStage.wake(); }],
  ['shapes.html', 'hunt', function () { finishHuntRound(); }],
  ['same-as.html', null, function () { CHOICES[correctChoiceIdx].btn.click(); }],
  ['clock.html', 'quiz', function () { document.querySelector('.clock-option[data-correct="1"]').click(); }],
  ['clock.html', 'next', function () { document.querySelector('.clock-option[data-correct="1"]').click(); }],
  ['clock.html', 'match', function () { finish.copyTheClock(); }],
  ['spelling.html', 'quiz', function () { document.querySelector('.choice[data-word="' + WORDS[quizTargetIndex] + '"]').click(); }],
  ['spelling.html', 'read', function () { document.querySelector('.choice[data-word="' + WORDS[readTargetIndex] + '"]').click(); }],
  ['spelling.html', 'spell', function () { WORDS[spellTargetIndex].split('').forEach(pressLetter); }],
  ['spelling.html', 'freeplay', function () { WORDS[0].split('').forEach(pressLetter); }],
  ['calculator.html', 'freeplay', function () { finish.sum(3); setTimeout(function () { document.querySelector('.count-btn').click(); }, 6000); }],
  ['calculator.html', 'quiz', function () { finish.sum(Number(document.querySelector('.make-goal__num').textContent)); }],
  ['memory.html', null, function () { completeMemoryLevel(); }],
  ['animal-friends.html', 'food', function () { finishRound(); }],
  ['animal-friends.html', 'homes', function () { finishRound(); }],
  ['animal-friends.html', 'babies', function () { finishRound(); }],
  ['dots.html', 'numbers', function () { finishLine(); board.wake(); }],
  ['dots.html', 'letters', function () { finishLine(); board.wake(); }],
  ['tangram.html', null, function () { finishPuzzle(); }],
  ['write.html', 'letters', function () { startParty(); board.wake(); }],
  ['write.html', 'words', function () { startParty(); board.wake(); }],
  ['light.html', 'match', function () { document.querySelector('#choices [aria-label="' + target.name + '"]').click(); }],
  ['paint.html', 'make', function () { finishWish(); }],
  ['fishing.html', 'catch', function () { finish.catchThem(); }],
  ['maze.html', null, function () { finishMazeBoard(); }],
  ['walk.html', 'walk', function () { finishWalkBoard(); }]
];

const CHEER_MS = 1500;
const LONGEST_PARTY_MS = 30000;

function inBed() { return document.body.classList.contains('session-ended'); }

async function openWithAMinuteLeft(page, open, press, game, mode) {
  await drawLess(page);
  await standInVoice(page, 300);
  await page.addInitScript(function () {
    window.finish = {
      rightTile: function () {
        const key = Object.keys(sessionStorage).find(function (key) { return key.endsWith(':quiz'); });
        document.querySelectorAll('#touch-grid, .color-grid, .animal-grid, .shape-grid, .opposite-grid')[0].children[JSON.parse(sessionStorage.getItem(key)).targetIndex].click();
      },
      chaseEach: function () {
        const arena = document.getElementById('chase-arena');
        const one = Array.from(arena.querySelectorAll('[class*="chase-"]')).filter(function (el) { return el.parentElement === arena; });
        const tapNext = function () {
          if (!one.length || document.querySelector('.confetti')) return;
          const box = one.shift().getBoundingClientRect();
          arena.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
          setTimeout(tapNext, 3000);
        };
        tapNext();
      },
      copyTheClock: function () {
        const now = new Date();
        const wanted = targetSegmentsForTime(get12Hour(now), now.getMinutes());
        const hits = Array.from(document.querySelectorAll('.clock-face--manual .seg-hit'));
        const digits = Array.from(new Set(hits.map(function (hit) { return hit.closest('svg'); })));
        hits.filter(function (hit) {
          const name = hit.getAttribute('data-seg');
          const digit = hit.closest('svg');
          return digit.querySelector('.seg[data-seg="' + name + '"]').classList.contains('on') !== Array.from(wanted[CLOCK_SLOTS[digits.indexOf(digit)]]).includes(name);
        }).forEach(function (hit) { hit.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
      },
      sum: function (total) {
        ['1', '+', String(total - 1), '='].forEach(function (key) { document.querySelector('[data-key="' + key + '"]').click(); });
      },
      catchThem: function () {
        while (!wish.done) caughtRight(swimmers.find(function (s) { return s.look && matchesWish(s.look, wish) && !wish.got.includes(s.look); }));
        catchShow = { s: swimmers[0], age: 0, x0: hook.x, y0: sea.top, a0: 0, said: true, hurry: false, flip: 0, away: false, awayAge: 0, open: false };
        board.wake();
      }
    };
  });
  await page.evaluate(function (endsAt) {
    localStorage.setItem('ariaPortalPlayTimer', JSON.stringify({ endsAt: endsAt, limitMinutes: 2 }));
  }, await page.evaluate(function () { return Date.now() + 60000; }));
  await open(game);
  const button = page.locator('.mode-btn:not(.active)[data-mode="' + mode + '"]');
  if (await button.count()) await press(button);
}

let sizes = 0;

atEverySize(function (test) {
  if (sizes++ === 0) {
    test('the rundown says nothing about what she did not play', { tag: '@core' }, async ({ page, open }) => {
      const games = Array.from(new Set(FINISHES.map(function ([game]) { return game; })));
      for (const game of games) {
        await page.evaluate(function () {
          localStorage.setItem('ariaPortalPlayTimer', JSON.stringify({ endsAt: Date.now() - 1000, limitMinutes: 2 }));
        });
        await open(game);
        await expect(page.locator('body'), game).toHaveClass(/session-ended/);
        await expect(page.locator('.score-section'), game).toHaveCount(0);
        await expect(page.locator('.session-end-sub'), game).toBeHidden();
      }
    });
  }

  test('the last-round badge covers neither Home nor a mode button', { tag: '@core' }, async ({ page, open, proof }) => {
    for (const size of [null, { width: 390, height: 664 }]) {
      if (size) await page.setViewportSize(size);
      for (const game of Array.from(new Set(FINISHES.map(function ([game]) { return game; })))) {
        await page.evaluate(function () {
          localStorage.setItem('ariaPortalPlayTimer', JSON.stringify({ endsAt: Date.now() + 500, limitMinutes: 1 }));
        });
        await open(game);
        await page.clock.runFor(1100);
        await expect(page.locator('#play-timer'), game).toHaveClass(/is-last/);
        expect(await page.evaluate(function () {
          const badge = document.getElementById('play-timer').getBoundingClientRect();
          return Array.from(document.querySelectorAll('.mode-btn, #link-home')).filter(function (el) {
            const r = el.getBoundingClientRect();
            return r.right > badge.left && r.left < badge.right && r.bottom > badge.top && r.top < badge.bottom;
          }).map(function (el) { return el.textContent.trim(); });
        }), game).toEqual([]);
      }
      await proof('last-round-badge-' + (size ? 'phone' : 'here'));
    }
  });

  FINISHES.forEach(function ([game, mode, finishIt]) {
    test('she finishes what she is on, cheers and all, before the friends go to bed, ' + game + ' ' + (mode || ''), { tag: '@after-push' }, async ({ page, open, press }) => {
      await openWithAMinuteLeft(page, open, press, game, mode);
      const picker = page.locator('.who-card').first();
      if (await picker.isVisible()) await press(picker);
      await page.clock.fastForward(61000);
      await expect(page.locator('#play-timer')).toHaveText('Last one');
      for (let i = 0; i < 3; i++) {
        await page.locator('#play-timer').dispatchEvent('pointerdown');
        await page.clock.fastForward(40000);
      }
      expect(await page.evaluate(inBed), 'two minutes on, she is still playing').toBe(false);
      await page.locator('#play-timer').dispatchEvent('pointerdown');
      await page.evaluate(finishIt);
      await page.clock.runFor(CHEER_MS);
      expect(await page.evaluate(inBed), 'the cheer is not cut short').toBe(false);
      await playUntil(page, inBed, LONGEST_PARTY_MS);
    });
  });

  async function answerInTheLastRound(page, open, press, sum) {
    await openWithAMinuteLeft(page, open, press, 'calculator.html', 'freeplay');
    await page.clock.fastForward(61000);
    await expect(page.locator('#play-timer')).toHaveText('Last one');
    for (const key of sum) await press(page.locator('.calc-key[data-key="' + key + '"]'));
    await playUntil(page, function () { return !document.querySelector('.calc-key[data-key="+"]').disabled; }, 9000);
  }

  test('a sum finished in the last round leaves her its dots to count, and counting them all ends it', async ({ page, open, press, proof }) => {
    await answerInTheLastRound(page, open, press, '9+8=');
    const dots = page.locator('.tray--result .dot');
    await expect(dots).toHaveCount(17);
    for (let i = 0; i < 17; i++) {
      await page.clock.fastForward(5000);
      expect(await page.evaluate(inBed), 'bedtime came after ' + i + ' dots').toBe(false);
      await press(dots.nth(i));
    }
    await expect(dots.last()).toHaveText('17');
    await proof('counted-in-the-last-round');
    await page.clock.runFor(4000);
    await press(page.locator('.recount-btn'));
    await page.clock.runFor(8000);
    expect(await page.evaluate(inBed), 'she had started to count again').toBe(false);
    await press(page.locator('.count-btn'));
    await playUntil(page, function () { return document.querySelectorAll('.tray--result .is-counted').length === 17; }, 20000);
    await page.clock.runFor(5000);
    expect(await page.evaluate(inBed), 'the cheer is cut short').toBe(false);
    await playUntil(page, inBed, 3000);
  });

  test('an answer she leaves alone in the last round ends a minute after her last touch', async ({ page, open, press }) => {
    await answerInTheLastRound(page, open, press, '2+3=');
    await press(page.locator('.tray--result .dot').first());
    await page.clock.fastForward(55000);
    expect(await page.evaluate(inBed)).toBe(false);
    await page.clock.fastForward(6000);
    expect(await page.evaluate(inBed)).toBe(true);
  });

  test('the last round has one sum: going on from its answer ends it, and so does an answer with no dots', async ({ page, open, press }) => {
    await answerInTheLastRound(page, open, press, '2+3=');
    await page.clock.runFor(3000);
    expect(await page.evaluate(inBed)).toBe(false);
    await press(page.locator('.calc-key[data-key="+"]'));
    expect(await page.evaluate(inBed)).toBe(true);
    await page.evaluate(function () { sessionStorage.clear(); });
    await openWithAMinuteLeft(page, open, press, 'calculator.html', 'freeplay');
    await page.clock.fastForward(61000);
    for (const key of '5-5=') await press(page.locator('.calc-key[data-key="' + key + '"]'));
    await playUntil(page, inBed, 9000);
  });

  test('one more minute is a promise: nothing leads out of the game while it lasts', { tag: '@core' }, async ({ page, open, press }) => {
    await openWithAMinuteLeft(page, open, press, 'paint.html', 'freeplay');
    await expect(page.locator('#link-home')).toBeVisible();
    await page.clock.fastForward(61000);
    await expect(page.locator('#play-timer')).toHaveText('One more minute');
    expect(await page.evaluate(function () { return LAST_MINUTE.line; }), 'she hears what it says').toBe('One more minute!');
    await expect(page.locator('#link-home')).toBeHidden();
  });

  test('light.html gives her one more minute even while she keeps picking colors', { tag: '@core' }, async ({ page, open, press }) => {
    await openWithAMinuteLeft(page, open, press, 'light.html', 'freeplay');
    await page.clock.fastForward(61000);
    await expect(page.locator('#play-timer')).toHaveText('One more minute');
    await page.clock.fastForward(55000);
    await press(page.locator('#wheel'));
    await page.clock.fastForward(6000);
    expect(await page.evaluate(inBed)).toBe(true);
    await expect(page.locator('.score-section')).toHaveCount(1);
  });

  test('in free play, where there is nothing to finish, a last round is a minute long', { tag: '@after-push' }, async ({ page, open, press }) => {
    await openWithAMinuteLeft(page, open, press, 'fishing.html', 'freeplay');
    await page.clock.fastForward(61000);
    for (const ms of [30000, 25000]) {
      await page.clock.fastForward(ms);
      expect(await page.evaluate(inBed)).toBe(false);
      await page.locator('#play-timer').dispatchEvent('pointerdown');
    }
    await page.clock.fastForward(6000);
    expect(await page.evaluate(inBed)).toBe(true);
  });
});
