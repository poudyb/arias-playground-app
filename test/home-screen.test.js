'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.webmanifest'), 'utf8'));
const pages = fs.readdirSync(ROOT).filter(function (name) { return name.endsWith('.html'); });

const COLOR_WITHOUT_TRANSPARENCY = 2;

function readPng(file) {
  const bytes = fs.readFileSync(path.join(ROOT, file));
  assert.strictEqual(bytes.toString('latin1', 1, 4), 'PNG', file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), color: bytes[25] };
}

test('every page can be put on the home screen, with the same icon', () => {
  assert.ok(pages.length >= 19, pages.join(' '));
  pages.forEach(function (name) {
    const source = fs.readFileSync(path.join(ROOT, name), 'utf8');
    assert.ok(source.includes('<link rel="manifest" href="app.webmanifest">'), name + ' leaves out the manifest');
    assert.ok(source.includes('<link rel="apple-touch-icon" href="assets/icon-180.png">'), name + ' leaves out the icon');
  });
});

test('its name is the same under the icon as on the page', () => {
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const name = /<title>([^<]+)<\/title>/.exec(home)[1];
  assert.strictEqual(app.name, name);
  assert.strictEqual(app.short_name, name);
});

test('from the home screen it opens on the home page, without the browser around it', () => {
  assert.strictEqual(app.display, 'standalone');
  assert.strictEqual(app.start_url, './');
  assert.strictEqual(app.scope, './');
});

test('the icons are the size they say and fill their square', () => {
  const icons = app.icons.concat([{ src: 'assets/icon-180.png', sizes: '180x180' }]);
  icons.forEach(function (icon) {
    const png = readPng(icon.src);
    assert.strictEqual(png.width + 'x' + png.height, icon.sizes, icon.src);
    assert.strictEqual(png.color, COLOR_WITHOUT_TRANSPARENCY, icon.src + ' has see-through parts');
  });
});

test('the home page lays out as many cards as it has, and keeps a score for each game that has a session', () => {
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const grids = Array.from(page.matchAll(/<div class="game-grid" id="([\w-]+)" style="--games: (\d+)">([\s\S]*?)\n\s*<\/div>/g));
  assert.strictEqual(grids.length, 2);
  grids.forEach(([, id, games, cards]) => { assert.strictEqual((cards.match(/<a class="game-tile/g) || []).length, Number(games), id); });
  const onCards = Array.from(page.matchAll(/<a class="game-tile[^>]*id="tile-([\w-]+)" href="([^"]+)"/g))
    .filter((match) => fs.readFileSync(path.join(ROOT, match[2]), 'utf8').includes('shared/session.js'))
    .map((match) => match[1]);
  const games = fs.readFileSync(path.join(ROOT, 'data', 'activities.js'), 'utf8');
  assert.deepStrictEqual(onCards, Array.from(games.matchAll(/\{ id: '([\w-]+)'/g), (match) => match[1]));
});
