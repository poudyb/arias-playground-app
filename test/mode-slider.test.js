const test = require('node:test');
const assert = require('node:assert');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const pages = readdirSync(ROOT).filter((name) => name.endsWith('.html')).map((name) => ({ name, source: readFileSync(path.join(ROOT, name), 'utf8') }));
const withModes = pages.filter((page) => /class="mode-btn/.test(page.source));

test('every page with modes has the slider, and no other page does', () => {
  assert.ok(withModes.length > 1);
  pages.forEach((page) => {
    const wanted = withModes.includes(page);
    ['shared/mode-slider.js', 'styles/mode-slider.css'].forEach((file) => {
      assert.strictEqual(page.source.includes('"' + file + '"'), wanted, page.name + ' and ' + file);
    });
  });
});
