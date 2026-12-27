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
