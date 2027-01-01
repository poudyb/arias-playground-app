const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('the home page has one card for each game, and each opens a page that is there', () => {
  const cards = [...readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<a class="(?:game-tile|special-card)[^>]* href="([^"]+)"/g)].map((match) => match[1]);
  const games = readdirSync(ROOT).filter((file) => file.endsWith('.html') && file !== 'index.html');
  assert.deepEqual(cards.sort(), games.sort());
});
