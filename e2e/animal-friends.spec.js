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
const able = choices.filter(function (c) { return !c.gone && isFriendsAnswer(ANIMAL_FRIENDS, mode, subject.key, c.key) === go.isRight; });
      const c = mode === 'food' && able.find(isOnPlate) || able[0];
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
    await page.evaluate(function () { localStorage.setItem('ariaFriends_food', JSON.stringify({ rung: 4, hits: 0, misses: 0 })); });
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
    await playUntil(page, function () { return round.at === 1; }, 12000);
    expect(await page.evaluate(function () { return [round.misses, settled[0].bellyWanted]; }), 'it ate what it asked for, and left without being told').toEqual([0, 1]);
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

  const openFood = async function (page, open, rung) {
    await page.evaluate(function (rung) { localStorage.setItem('ariaFriends_food', JSON.stringify({ rung: rung, hits: 0, misses: 0 })); }, rung);
    await drawLess(page);
    await open('animal-friends.html');
    await playUntil(page, asked, 5000);
  };
  const feed = async function (page, times, wait) {
    for (let i = 0; i < times; i++) {
      const spot = await place(page, 'answer', true);
      await page.mouse.click(spot[0], spot[1]);
      await page.clock.runFor(wait);
    }
  };
  const plates = function (page) { return page.evaluate(function () { return choices.map(function (f) { return f.key; }); }); };

  test('Food: first she only finds what it eats, and one right bite brings the next animal', { tag: '@core' }, async ({ page, open, proof }) => {
    await openFood(page, open, 0);
    expect(await page.evaluate(function () { return [mode, round.wants]; }), 'it opens on Food').toEqual(['food', 1]);
    expect(new Set(await plates(page)).size, 'a different food on each plate').toBe(9);
    await page.evaluate(function () { if (subject.key === 'pig') { subject.key = 'rabbit'; choices[0].key = 'carrot'; choices[1].key = 'fish'; } });
    await carry(page, await place(page, 'answer', false), await place(page, 'animal'));
    await page.mouse.up();
    await page.clock.runFor(300);
    await proof('yuck');
    await expect(page.locator('.celebration-emoji')).toHaveText('❌');
    await page.clock.runFor(2000);
    const said = await listen(page);
    await feed(page, 4, 120);
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 7000);
    expect((await said()).filter(function (line) { return /burp|many/i.test(line); }), 'more taps are never too many of something she was not asked to count').toEqual([]);
    expect(new Set(await plates(page)).size, 'the next one has to be found again').toBe(9);
  });

  test('Food: counting, the plates hold only what it eats, the circles fill, and it leaves by itself', { tag: '@core' }, async ({ page, open, proof }) => {
    await openFood(page, open, 2);
    const wants = await page.evaluate(function () { return round.wants; });
    expect(wants).toBeGreaterThan(1);
    expect(new Set(await plates(page)).size, 'one thing to work out at a time').toBe(1);
    await proof('how-many');
    await feed(page, wants, 1700);
    await proof('full');
    await expect(page.getByRole('button', { name: 'All done' }), 'nothing to confirm').toHaveCount(0);
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 7000);
    expect(await page.evaluate(function () { return round.misses; })).toBe(0);
  });

  test('Food: more than it asked for is eaten too, it swells, burps itself back to size and leaves content', async ({ page, open, proof }) => {
    await openFood(page, open, 2);
    await page.evaluate(function () { round.wants = 2; });
    const said = await listen(page);
    await feed(page, 9, 650);
    await playUntil(page, function () { return platesAreEmpty(); }, 9000);
    expect(await page.evaluate(function () { return round.eaten; }), 'the plates are the only limit').toBe(9);
    expect(await page.evaluate(function () { return subject.bellyWanted; }), 'rounder with every bite').toBeGreaterThan(2);
    await proof('fatter-and-fatter');
    await playUntil(page, function () { return subject.mouth > 0.5; }, 3000);
    await proof('big-burp');
    await page.clock.runFor(900);
    expect(await page.evaluate(function () { return [round.eaten, round.misses, subject.mood, subject.bellyWanted]; }), 'it keeps what she gave, and is its own size again').toEqual([9, 0, 'happy', 1]);
    await playUntil(page, function () { return round.at === 1; }, 5000);
    const heard = await said();
    expect(heard.filter(function (line) { return line === '*burp*'; }).length).toBe(1);
    expect(heard.filter(function (line) { return /many/i.test(line); }), 'a joke, once it has burped').toEqual(['Too many!']);
  });

  test('Food: past ten she counts out thirteen, and they count on from a full ten frame', async ({ page, open, proof }) => {
    await openFood(page, open, 9);
    await page.evaluate(function () { round.wants = 13; });
    const counted = function () { return page.evaluate(function () { return round.counted; }); };
    await feed(page, 13, 900);
    await proof('thirteen-given');
    await playUntil(page, function () { return round.counted === 10; }, 5000);
    await proof('a-full-ten');
    await playUntil(page, function () { return round.counted === 13; }, 5000);
    expect(await counted()).toBe(13);
    await playUntil(page, function () { return subject.lickLeft > 0; }, 3000);
    await proof('licks-its-lips');
    await playUntil(page, function () { return round.at === 1 && stage === 'ask'; }, 9000);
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
