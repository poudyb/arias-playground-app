'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const NOT_PART_OF_THE_APP = ['.git', 'e2e', 'e2e-proof', 'node_modules', 'test'];
const SETS_VOICE = /(?:\.\s*voice|\[\s*(['"`])voice\1\s*\])\s*(?:\|\||&&|\?\?)?=(?!=)|\bassign\([^;]*\bvoice\b/g;

function pagesAndScripts() {
  return fs.readdirSync(ROOT)
    .filter(function (name) { return !NOT_PART_OF_THE_APP.includes(name); })
    .flatMap(function (name) {
      const full = path.join(ROOT, name);
      if (!fs.statSync(full).isDirectory()) return [name];
      return fs.readdirSync(full, { recursive: true }).map(function (inner) { return path.join(name, inner); });
    })
    .filter(function (file) { return /\.(?:html|m?js)$/.test(file); });
}

test('no page or script chooses a speech voice, so the device speaks with its own', () => {
  const files = pagesAndScripts();
  assert.ok(files.includes('index.html'));
  assert.ok(files.includes(path.join('shared', 'speech.js')));
  const found = files.flatMap(function (file) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    return Array.from(source.matchAll(SETS_VOICE), function (match) {
      return file + ':' + source.slice(0, match.index).split('\n').length + '  ' + match[0];
    });
  });
  assert.deepStrictEqual(found, []);
});

test('the cheer she lights up at sounds the same in every game that says it', () => {
  const said = pagesAndScripts().flatMap(function (file) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    return Array.from(source.matchAll(/.*Hooray!.*/g), function (match) { return match[0]; });
  });
  assert.ok(said.length >= 6);
  said.forEach(function (line) { assert.ok(line.includes("speakText('Hooray! You did it!', { rate: 0.95 })"), line.trim()); });
});
