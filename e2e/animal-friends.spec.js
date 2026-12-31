const { atEverySize, drawLess, playUntil, expect } = require('./play');

// Where the animal at the front, a home, a food or a baby is on the screen.
// `isRight` picks a right answer or a wrong one.
async function place(page, what, isRight) {
  const at = await page.evaluate(function (go) {
    const friend = ANIMAL_FRIENDS[subject.key];
    let x = subject.x;
    let y = subject.y - subject.size * 50;
    if (go.what === 'answer' && mode === 'homes') {
      const home = land.homes[Object.keys(land.homes).find(function (key) { return friend.home.includes(key) === go.isRight; })];
      x = home.x;
      y = home.y - home.u * 34;
    } else if (go.what === 'answer') {
      const c = choices.find(function (c) { return !c.gone && isFriendsAnswer(ANIMAL_FRIENDS, mode, subject.key, c.key) === go.isRight; });
      x = c.x;
      y = c.y - (mode === 'babies' ? c.size * 45 : 0);
    }
    const box = canvasEl.getBoundingClientRect();
    return [box.left + x, box.top + y];
  }, { what: what, isRight: isRight });
  return at;
}

async function carry(page, from, to) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) {
    await page.mouse.move(from[0] + (to[0] - from[0]) * i / 5, from[1] + (to[1] - from[1]) * i / 5);
    await page.clock.runFor(50);
  }
  await page.clock.runFor(200);
}

function asked() { return stage === 'ask' && !wrongPause.isResting(); }

async function listen(page) {
  await page.evaluate(function () {
    const speak = speakText;
    window.saidLines = [];
    window.cries = [];
    speakText = function (text, options) {
      window.saidLines.push(text);
      return speak(text, options);
    };
    const shout = cryOut;
    cryOut = function (shouts) {
      window.saidLines.push(shouts.join(' '));
      window.cries.push(shouts.join(' '));
      return shout(shouts);
    };
    const play = audio.playAlone;
    audio.playAlone = function (name, schedule) {
      if (name === 'burp') window.saidLines.push('*burp*');
      return play(name, schedule);
    };
  });
  return function () { return page.evaluate(function () { return window.saidLines; }); };
}

async function touchPastThumb(page, thumb, at) {
  const fingers = await page.context().newCDPSession(page);
  const resting = { id: 1, x: thumb[0], y: thumb[1] };
  await fingers.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [resting] });
  await page.clock.runFor(100);
  await fingers.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [resting, { id: 2, x: at[0], y: at[1] }] });
  await fingers.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.clock.runFor(100);
}

atEverySize(function (test) {
  test('Homes: a home she touches while nobody is asking says its name, and an animal that has arrived can go home at once', async ({ page, open, press }) => {
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="homes"]'));
    const said = await listen(page);
    await page.clock.runFor(200);
    expect(await page.evaluate(function () { return stage; })).toBe('arrive');
    const barn = await page.evaluate(function () {
      const box = canvasEl.getBoundingClientRect();
      return [box.left + land.homes.barn.x, box.top + land.homes.barn.y - land.homes.barn.u * 34];
    });
    await page.mouse.click(barn[0], barn[1]);
    await page.clock.runFor(200);
    expect(await said()).toEqual(['barn']);
    expect(await page.evaluate(function () { return land.homes.barn.open; }), 'the barn opens to her touch').toBeGreaterThan(0.3);
    await playUntil(page, function () { return subject && !subject.trip; }, 3000);
    const spot = await place(page, 'answer', true);
    await page.mouse.click(spot[0], spot[1]);
    expect(await page.evaluate(function () { return stage; })).toBe('show');
    await page.clock.runFor(1200);
    const next = await page.evaluate(function () { return Date.now(); });
    await playUntil(page, asked, 5000);
    expect(await page.evaluate(function () { return Date.now(); }) - next, 'the next animal is there soon').toBeLessThan(3700);
  });

  test('Homes: a thumb resting on the animal does not stop her other hand', { tag: ['@two-fingers', '@core'] }, async ({ page, open, press, hasTouch }) => {
    if (!hasTouch) return;
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="homes"]'));
    await playUntil(page, asked, 5000);
    await touchPastThumb(page, await place(page, 'animal'), await place(page, 'answer', true));
    expect(await page.evaluate(function () { return stage; })).toBe('show');
  });

  test('Food: quick taps all count, and the hint gives her time', async ({ page, open, press }) => {
    await page.evaluate(function () { localStorage.setItem('ariaFriends_food', JSON.stringify({ rung: 3, hits: 0, misses: 0 })); });
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="food"]'));
    await playUntil(page, asked, 5000);
    const wants = await page.evaluate(function () { return round.wants; });
    await page.clock.runFor(11000);
    expect(await page.evaluate(function () { return round.hinted; })).toBe(false);
    await page.clock.runFor(1500);
    expect(await page.evaluate(function () { return round.hinted; })).toBe(true);
    const spot = await place(page, 'answer', true);
    for (let i = 0; i < wants; i++) {
      await page.mouse.click(spot[0], spot[1]);
      await page.clock.runFor(250);
    }
    await playUntil(page, function () { return stage === 'ask' && round.eaten === round.wants && !round.eating; }, 9000);
    const said = await listen(page);
    await page.clock.runFor(12500);
    expect(await said(), 'when it has enough, the hint asks if she is done').toEqual(['All done?']);
    await press(page.getByRole('button', { name: 'All done' }));
    await playUntil(page, function () { return round.at === 1; }, 9000);
    expect(await page.evaluate(function () { return [round.misses, settled[0].bellyWanted]; }), 'it ate what it asked for').toEqual([0, 1]);
  });

  test('Homes: the same 8 homes stay, the wrong one gets the X, and at the end they all sleep', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="homes"]'));
    await playUntil(page, asked, 5000);
    await proof('who-lives-where');
    const homes = await page.evaluate(function () { return Object.keys(land.homes); });
    expect(homes.length).toBe(8);

    await carry(page, await place(page, 'animal'), await place(page, 'answer', false));
    await page.mouse.up();
    await expect(page.locator('.celebration-emoji')).toHaveText('❌');
    await page.clock.runFor(2000);
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);

    await carry(page, await place(page, 'animal'), await place(page, 'answer', true));
    await proof('door-opens');
    await page.mouse.up();
    await page.clock.runFor(1500);
    await proof('home');
    await playUntil(page, asked, 6000);
    const many = await page.evaluate(function () { return round.queue.length; });
    for (let i = 1; i < many; i++) {
      const spot = await place(page, 'answer', true);
      await page.mouse.click(spot[0], spot[1]);
      await playUntil(page, i < many - 1 ? asked : function () { return stage === 'party'; }, 7000);
    }
    expect(await page.evaluate(function () { return Object.keys(land.homes); })).toEqual(homes);
    expect(await page.evaluate(function () { return Object.keys(land.homes).reduce(function (n, key) { return n + land.homes[key].here.length; }, 0); }), 'they stay in their homes').toBe(many);
    await playUntil(page, function () { return night > 0.95; }, 7000);
    await page.clock.runFor(900);
    await proof('asleep');
    await playUntil(page, function () { return stage === 'ask' && round.at === 0; }, 12000);
  });

  test('Food: it says yuck to the wrong one, and wants as many as its dots say', async ({ page, open, press, proof }) => {
    await page.evaluate(function () { localStorage.setItem('ariaFriends_food', JSON.stringify({ rung: 2, hits: 0, misses: 0 })); });
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="food"]'));
    // The pig eats everything, so there is nothing wrong to give it.
    await page.evaluate(function () { round.queue = round.queue.map(function (key) { return key === 'pig' ? 'rabbit' : key; }); if (subject.key === 'pig') subject.key = 'rabbit'; });
    await playUntil(page, asked, 5000);
    const wants = await page.evaluate(function () { return round.wants; });
    expect(wants).toBeGreaterThan(1);
    await carry(page, await place(page, 'answer', false), await place(page, 'animal'));
    await page.mouse.up();
    await page.clock.runFor(300);
    await proof('yuck');
    await expect(page.locator('.celebration-emoji')).toHaveText('❌');
    await page.clock.runFor(2000);
    for (let i = 0; i < wants; i++) {
      expect(await page.evaluate(function () { return round.eaten; })).toBe(i);
      const spot = await place(page, 'answer', true);
      if (i) await page.mouse.click(spot[0], spot[1]);
      else {
        await carry(page, spot, await place(page, 'animal'));
        await proof('open-wide');
        await page.mouse.up();
      }
      await page.clock.runFor(700);
      if (i === 0) await proof('munch');
      await page.clock.runFor(900);
    }
    await proof('full');
    await press(page.getByRole('button', { name: 'All done' }));
    await page.clock.runFor(400);
    await proof('all-done');
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 7000);
    expect(await page.evaluate(function () { return settled.length; })).toBe(1);
  });

  test('Food: once she finds what it eats, every plate has some, and the extras come back to the plates', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('animal-friends.html');
    expect(await page.evaluate(function () { return mode; }), 'it opens on Food').toBe('food');
    await playUntil(page, asked, 5000);
    const plates = function () { return page.evaluate(function () { return choices.map(function (f) { return f.gone ? '-' : f.key; }); }); };
    expect(new Set(await plates()).size, 'a different food on each plate').toBe(8);
    const spot = await place(page, 'answer', true);
    for (let i = 0; i < 4; i++) {
      await page.mouse.click(spot[0], spot[1]);
      await page.clock.runFor(150);
    }
    await playUntil(page, function () { return round.eaten === 4 && stage === 'ask'; }, 6000);
    const left = await plates();
    expect(left.filter(function (key) { return key === '-'; }).length, 'four taps on one spot feed it four').toBe(4);
    expect(new Set(left).size, 'and all that is left is what it eats').toBe(2);
    await proof('stuffed-from-one-spot');
    await press(page.getByRole('button', { name: 'All done' }));
    await page.clock.runFor(2000);
    expect((await plates()).filter(function (key) { return key === '-'; }).length, 'three too many are back').toBe(1);
    await proof('back-on-the-plates');
    await press(page.getByRole('button', { name: 'All done' }));
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 7000);
    expect(new Set(await plates()).size, 'the next one has to be asked again').toBe(8);
  });

  test('Food: from the very first animal it can be given too much, and the burp comes the moment she says so', async ({ page, open, press, proof }) => {
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="food"]'));
    await playUntil(page, asked, 5000);
    expect(await page.evaluate(function () { return round.wants; })).toBe(1);
    const cloth = await page.evaluate(function () {
      const check = Math.min(land.w, land.h) / 11;
      const scale = canvasEl.width / land.w;
      return [2.5, 3.5].map(function (across) {
        return canvasEl.getContext('2d').getImageData(across * check * scale, (land.h - land.front + check * 0.3) * scale, 1, 1).data.slice(0, 3).join();
      });
    });
    expect(cloth[0], 'the blanket is darker where its stripes cross').not.toBe(cloth[1]);
    const said = await listen(page);
    const allDone = page.getByRole('button', { name: 'All done' });
    const feed = async function (times) {
      for (let i = 0; i < times; i++) {
        const spot = await place(page, 'answer', true);
        await page.mouse.click(spot[0], spot[1]);
        await playUntil(page, function () { return !round.eating; }, 3000);
      }
    };
    await expect(allDone, 'nothing to be done with yet').toHaveCount(0);
    await feed(3);
    await proof('two-too-many');
    const before = await page.evaluate(function () { return { heard: window.saidLines.length, belly: subject.bellyWanted }; });
    expect(before.belly, 'rounder than when it is full').toBeGreaterThan(1.5);
    expect(await page.evaluate(function () { return subject.mood; }), 'it stays stuffed until she says').toBe('stuffed');
    await press(allDone);
    await page.clock.runFor(200);
    expect((await said()).slice(before.heard), 'the burp is the answer, with nothing said first').toEqual(['*burp*']);
    await page.clock.runFor(250);
    await proof('flying-back-out');
    await page.clock.runFor(350);
    expect(await page.evaluate(asked), 'she can feed it again within a second').toBe(true);
    expect((await said()).slice(before.heard)).toEqual(['*burp*', 'Too! Many!']);
    await page.clock.runFor(900);
    expect(await page.evaluate(function () { return flung.length; }), 'nothing is left in the air').toBe(0);
    await proof('all-back-out');
    expect(await page.evaluate(function () { return round.eaten; })).toBe(1);

    await feed(7);
    await page.clock.runFor(2000);
    expect(await page.evaluate(function () { return [round.eaten, stage, window.cries.length]; }), 'full to the top, it waits for her to say so').toEqual([6, 'ask', 1]);
    await proof('full-to-the-top');
    await press(allDone);
    await playUntil(page, function () { return round.eaten === 1 && stage === 'ask'; }, 5000);
    await page.clock.runFor(2000);
    expect(await page.evaluate(function () { return window.cries; }), 'cried out as often as she likes').toEqual(['Too! Many!', 'Too! Many!']);
    expect(await page.evaluate(function () { return [round.misses, round.slips, friendsRoundOutcome(round.misses, round.hinted || round.overfed)]; }), 'a joke is not a mistake').toEqual([0, 0, 'assisted']);
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);

    await feed(1);
    const spot = await place(page, 'answer', true);
    await page.mouse.click(spot[0], spot[1]);
    await page.clock.runFor(100);
    await press(allDone);
    await playUntil(page, function () { return window.cries.length === 3; }, 3000);
    await playUntil(page, asked, 3000);
    expect(await page.evaluate(function () { return round.eaten; }), 'said while it was still chewing, and it counted').toBe(1);

    await press(allDone);
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 7000);
  });

  test('Food: with only a number to go by, she says when it has had enough', async ({ page, open, press, proof }) => {
    await page.evaluate(function () { localStorage.setItem('ariaFriends_food', JSON.stringify({ rung: 4, hits: 0, misses: 0 })); });
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="food"]'));
    await playUntil(page, asked, 5000);
    await page.evaluate(function () { round.wants = 2; });
    const said = await listen(page);
    const enough = page.getByRole('button', { name: 'All done' });
    const eaten = function () { return page.evaluate(function () { return round.eaten; }); };
    const face = function () { return page.evaluate(function () { return { mood: subject.mood, cheeks: subject.puff > 0.9, mouth: subject.mouth > 0.5 }; }); };
    const feed = async function () {
      const spot = await place(page, 'answer', true);
      await page.mouse.click(spot[0], spot[1]);
      await page.clock.runFor(1700);
    };
    await expect(enough).toHaveCount(0);
    await feed();
    await expect(enough).toHaveCSS('opacity', '1');
    await proof('one-so-far');
    await press(enough);
    await page.clock.runFor(300);
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    expect(await eaten(), 'still hungry').toBe(1);
    await feed();
    await feed();
    expect(await eaten(), 'it takes one too many').toBe(3);
    expect((await face()).mood, 'eyes squeezed shut').toBe('stuffed');
    await proof('one-too-many');
    await press(enough);
    await page.clock.runFor(350);
    expect(await face(), 'the burp, and relief').toEqual({ mood: 'happy', cheeks: false, mouth: true });
    await proof('burp');
    expect((await said()).filter(function (line) { return /^burp/i.test(line); }), 'the burp is heard, not said').toEqual([]);
    await playUntil(page, asked, 9000);
    expect(await eaten()).toBe(2);
    await expect(page.locator('.celebration-emoji')).toHaveCount(0);
    await press(enough);
    await page.clock.runFor(2100);
    await proof('counting-over');
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 9000);
    await expect(enough).toHaveCount(0);
  });

  test('Food: past ten she counts out thirteen, says when, and they count on from a full ten frame', async ({ page, open, press, proof }) => {
    await page.evaluate(function () { localStorage.setItem('ariaFriends_food', JSON.stringify({ rung: 8, hits: 0, misses: 0 })); });
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="food"]'));
    await playUntil(page, asked, 5000);
    await page.evaluate(function () { round.wants = 13; });
    const enough = page.getByRole('button', { name: 'All done' });
    const counted = function () { return page.evaluate(function () { return round.counted; }); };
    for (let i = 0; i < 13; i++) {
      const spot = await place(page, 'answer', true);
      await page.mouse.click(spot[0], spot[1]);
      await page.clock.runFor(1000);
      expect(await page.evaluate(asked), 'ready again within a second of bite ' + (i + 1)).toBe(true);
      expect(await page.evaluate(function () { return round.eaten; })).toBe(i + 1);
    }
    await expect(enough).toHaveCSS('opacity', '1');
    await proof('thirteen-given');
    await press(enough);
    await page.clock.runFor(1600);
    expect(await counted(), 'the first ten frame fills all at once').toBe(10);
    await proof('a-full-ten');
    await page.clock.runFor(1800);
    expect(await counted(), 'counted on to thirteen').toBe(13);
    await proof('counted');
    await playUntil(page, function () { return subject.lickLeft > 0; }, 2000);
    expect(await page.evaluate(function () { return subject.mood; }), 'it licks its lips, happy').toBe('happy');
    await proof('licks-its-lips');
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 9000);
    expect(await page.evaluate(function () { return settled.length; })).toBe(1);
    await expect(enough).toHaveCount(0);
  });

  test('Babies: the baby she carries to its mother stays with her', async ({ page, open, press, proof }) => {
    await page.evaluate(function () { localStorage.setItem('ariaFriends_babies', JSON.stringify({ rung: 3, hits: 0, misses: 0 })); });
    await drawLess(page);
    await open('animal-friends.html');
    await press(page.locator('.mode-btn[data-mode="babies"]'));
    await playUntil(page, asked, 6000);
    await proof('six-babies');
    const spot = await place(page, 'answer', false);
    await page.mouse.click(spot[0], spot[1]);
    await expect(page.locator('.celebration-emoji')).toHaveText('❌');
    await page.clock.runFor(2200);
    await carry(page, await place(page, 'answer', true), await place(page, 'animal'));
    await proof('dangling');
    await page.mouse.up();
    await page.clock.runFor(1500);
    await proof('hug');
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 7000);
    expect(await page.evaluate(function () { return [choices.length, settled.length]; })).toEqual([5, 2]);
    await proof('next-mother');
  });

  test('Whatever a holiday leaves lying on the ground hops when she touches it', async ({ page, proof }) => {
    await drawLess(page);
    for (const season of ['christmas', 'easter']) {
      for (const game of ['homes', 'babies']) {
        await page.goto('/animal-friends.html?season=' + season);
        await page.locator('.mode-btn[data-mode="' + game + '"]').click();
        await playUntil(page, asked, 9000);
        const things = await page.evaluate(function () {
          const box = canvasEl.getBoundingClientRect();
          return SEASON.yardSpots.map(function (p, i) {
            return [i, box.left + land.w * p[0], box.top + land.h * (yardTop + (1 - yardTop) * p[1])];
          }).filter(function (at) {
            const x = at[1] - box.left;
            const y = at[2] - box.top;
            return !homeAt(x, y) && !choiceAt(x, y) && !foodOnPlateAt(x, y) && !touches(subject, x, y);
          });
        });
        expect(things.length, 'things in reach in ' + game + ', ' + season).toBeGreaterThan(1);
        const missed = [];
        for (const [i, x, y] of things) {
          await page.mouse.click(x, y);
          await page.clock.runFor(200);
          if (!await page.evaluate(function (i) { return yardHop(i) > 0.2; }, i)) missed.push(i);
        }
        expect(missed, 'things that did not hop in ' + game + ', ' + season).toEqual([]);
        expect(await page.evaluate(function () { return round.misses; })).toBe(0);
        await proof('hop-' + game + '-' + season);
      }
    }
  });

  test('The home page keeps two groups of games with a line between', async ({ page, proof }) => {
    await page.goto('/index.html');
    const above = await page.locator('#games .game-tile').last().boundingBox();
    const line = await page.locator('.game-divider').boundingBox();
    const below = await page.locator('#games-below .game-tile').first().boundingBox();
    expect(above.y + above.height, 'the line is under the first group').toBeLessThanOrEqual(line.y);
    expect(line.y + line.height, 'the line is over the second group').toBeLessThanOrEqual(below.y);
    await page.locator('.game-divider').scrollIntoViewIfNeeded();
    await page.locator('#games-below').scrollIntoViewIfNeeded();
    await proof('two-groups');
  });
});
