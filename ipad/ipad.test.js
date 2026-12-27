const assert = require('node:assert');
const { readdirSync } = require('node:fs');
const path = require('node:path');
const { after, before, test } = require('node:test');
const { startIpad } = require('./ipad');

const PAGES = readdirSync(path.join(__dirname, '..')).filter(function (file) { return file.endsWith('.html'); });
const STATUS_BAR_PX = 40;
const SOON_MS = 10000;
const A_NEW_IPADS_FIRST_VOICE_MS = 60000;

let ipad;

function rest(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

async function until(what, isTrue, { most = SOON_MS, args = [] } = {}) {
  for (const end = Date.now() + most; Date.now() < end;) {
    if (await ipad.run(isTrue, ...args)) return;
    await rest(250);
  }
  assert.fail('not within ' + most / 1000 + ' s: ' + what);
}

function zoom() {
  return ipad.run(function () { return visualViewport.scale; });
}

async function pinch(from, to) {
  const { wide, high } = await ipad.screen();
  const fingers = [-1, 1].map(function (side) {
    return { from: [wide / 2 + side * from, high * 0.58], to: [wide / 2 + side * to, high * 0.58], down: 0, up: 0.6 };
  });
  await ipad.touch(...fingers);
  await rest(1200);
}

async function tap(point) {
  const at = await ipad.onScreen(point);
  await ipad.touch({ from: at, down: 0, up: 0.1 });
}

async function touchWithThumbResting(from, to = from) {
  const thumb = await ipad.onScreen(await ipad.run(function () { return [14, Math.round(innerHeight / 2)]; }));
  const finger = { from: await ipad.onScreen(from), to: await ipad.onScreen(to), down: 0.5, up: from === to ? 0.6 : 1.3 };
  await ipad.touch({ from: thumb, down: 0, up: finger.up + 0.6 }, finger);
}

function middleOf(selector) {
  return ipad.run(function (selector) {
    const box = document.querySelector(selector).getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  }, selector);
}

function nextDot() {
  return ipad.run(function () {
    const box = canvasEl.getBoundingClientRect();
    const at = spotOf(picture.at);
    return [box.left + at[0], box.top + at[1]];
  });
}

function dotsJoined() {
  return ipad.run(function () { return picture.at; });
}

async function turnThereAndBack(proofName) {
  for (const way of ['portrait', 'landscape']) {
    await ipad.turn(way);
    await until('the page turning to ' + way, function (way) { return (innerWidth > innerHeight) === (way === 'landscape'); }, { args: [way] });
    await rest(1500);
    const stretch = await ipad.run(function () {
      const box = canvasEl.getBoundingClientRect();
      return (canvasEl.width / canvasEl.height) / (box.width / box.height);
    });
    assert.ok(Math.abs(stretch - 1) < 0.01, 'the dots are ' + stretch.toFixed(2) + ' times as wide as they should be in ' + way);
    await ipad.proof(proofName + '-' + way);
  }
  const joined = await dotsJoined();
  await tap(await nextDot());
  await until('the next dot answering after a turn', function (joined) { return picture.at === joined + 1; }, { args: [joined] });
}

before(async function () {
  ipad = await startIpad();
  await ipad.open('dots.html');
  await ipad.turn('landscape');
});

after(function () {
  return ipad && ipad.stop();
});

for (const [guard, ask] of [['the styles alone', '?stylesalone'], ['the styles and the script', '']]) {
  test('two fingers spreading apart never zoom any page, held by ' + guard, async function () {
    for (const page of ask ? PAGES : ['index.html', 'tangram.html', 'calculator.html']) {
      await ipad.open(page + ask);
      await rest(600);
      await pinch(40, 350);
      assert.strictEqual(await zoom(), 1, page);
    }
  });
}

test('a page left zoomed in can be pinched back out', async function () {
  await ipad.open('tangram.html?letzoom');
  await rest(1000);
  await pinch(40, 350);
  assert.ok(await zoom() > 1.5, 'the page is zoomed in');
  await ipad.reload();
  await rest(1000);
  assert.ok(await zoom() > 1.5, 'it is still zoomed in when opened again');
  await ipad.proof('stuck-zoomed-in');
  await pinch(350, 40);
  await pinch(350, 40);
  assert.ok(await zoom() < 1.05, 'it is back to its own size');
  await ipad.proof('pinched-back-out');
});

test('a resting thumb never blocks another finger', async function () {
  await ipad.open('calculator.html');
  await rest(1000);
  await touchWithThumbResting(await middleOf('.calc-key[data-key="5"]'));
  await until('the calculator showing 5', function () { return document.querySelector('.calc-screen').textContent.includes('5'); });

  await ipad.open('dots.html');
  await rest(1500);
  await touchWithThumbResting(await nextDot());
  await until('the first dot answering', function () { return picture.at === 1; });

  await ipad.open('tangram.html');
  await rest(1500);
  const piece = await ipad.run(function () {
    const box = canvasEl.getBoundingClientRect();
    const place = toPx(placeMiddle(puzzle.places[0]));
    return { from: [box.left + pieces[0].x, box.top + pieces[0].y], to: [box.left + place[0], box.top + place[1] + TOUCH_LIFT_PX] };
  });
  await touchWithThumbResting(piece.from, piece.to);
  await until('the piece landing in its place', function () { return Boolean(pieces[0].seat || pieces[0].parked); });
  await ipad.proof('piece-moved');
});

test('her first touch brings the voice and the sounds, even when it is a drag', async function () {
  for (const page of ['fishing.html', 'dots.html']) {
    await ipad.open(page);
    await rest(2000);
    assert.deepStrictEqual(await ipad.run(function () { return heard; }), [], page + ' is quiet until she touches it');
    const { wide, high } = await ipad.screen();
    await ipad.touch({ from: [wide * 0.5, high * 0.93], to: [wide * 0.7, high * 0.7], down: 0, up: 0.6 });
    await tap(await ipad.run(function () { return [innerWidth * 0.5, innerHeight * 0.93]; }));
    await until(page + ' speaking', function () { return heard.some(Boolean); }, { most: A_NEW_IPADS_FIRST_VOICE_MS });
    await until(page + ' able to play sounds', function () {
      return audioContexts.length > 0 && audioContexts.every(function (sound) { return sound.state === 'running'; });
    });
  }
});

test('a game keeps its shape when the iPad is turned there and back', async function () {
  await ipad.open('dots.html');
  await rest(1500);
  await turnThereAndBack('dots-turned');
});

test('from the home screen it opens full screen, under its own name', async function () {
  await ipad.open('index.html');
  await rest(1500);
  await ipad.addToHomeScreen();
  await ipad.openFromHomeScreen("Aria's Playroom");
  await rest(2000);
  const { wide, high } = await ipad.screen();
  const app = await ipad.run(function () { return { alone: navigator.standalone, wide: innerWidth, high: innerHeight }; });
  assert.ok(app.alone && app.wide === wide && app.high > high - STATUS_BAR_PX, 'no part of Safari around it: ' + JSON.stringify([app, wide, high]));
  await ipad.proof('home-screen-app');
  await ipad.run(function () { document.querySelector('a[href="dots.html"]').scrollIntoView({ block: 'center' }); });
  await rest(800);
  const card = await middleOf('a[href="dots.html"]');
  const opened = await ipad.pageOpenedBy(function () { return tap(card); });
  assert.strictEqual(opened.path, '/dots.html');
  await rest(1500);
  assert.strictEqual(await ipad.run(function () { return navigator.standalone; }), true, 'a game opens inside the app, not in Safari');
  await turnThereAndBack('app-turned');
});
