'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const played = read('e2e/last-round.spec.js');
const games = readdirSync(ROOT).filter((file) => file.endsWith('.html') && read(file).includes('shared/session.js'));

test('every mode of every game is played to its end after time runs out, or says it has no end', () => {
  assert.ok(games.length > 10);
  const missing = games.flatMap((game) => {
    if (/<body data-endless>/.test(read(game))) return [];
    const modes = [...read(game).matchAll(/class="mode-btn[^>]*data-mode="(\w+)"( data-endless)?/g)];
    const ending = modes.filter(([, , endless]) => !endless).map(([, mode]) => `['${game}', '${mode}',`);
    return (modes.length ? ending : [`['${game}', null,`]).filter((row) => !played.includes(row));
  });
  assert.deepEqual(missing, []);
});
