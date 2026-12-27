'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const NOT_PART_OF_THE_APP = ['.git', 'e2e', 'e2e-proof', 'ipad', 'node_modules', 'test'];
const SOUND_GATES = [path.join('shared', 'speech.js'), path.join('shared', 'feedback.js')];
const UNLOCKS_AUDIO = 'setupInteractionUnlock([function() { audio.getAudioCtx(); }]);';
const PLAYS_SOUND = /speechSynthesis|SpeechSynthesisUtterance|AudioContext|getAudioCtx|\bnew Audio\b|<audio\b|<video\b|createElement\(\s*['"`](?:audio|video)/g;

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

test('no page or script makes a sound except through speech.js and feedback.js', () => {
  const files = pagesAndScripts();
  assert.ok(files.includes(path.join('scripts', 'animals-page.js')));
  const found = files.filter(function (file) { return !SOUND_GATES.includes(file); }).flatMap(function (file) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8').split(UNLOCKS_AUDIO).join('');
    return Array.from(source.matchAll(PLAYS_SOUND), function (match) {
      return file + ':' + source.slice(0, match.index).split('\n').length + '  ' + match[0];
    });
  });
  assert.deepStrictEqual(found, []);
});

test('nothing on the screen can silence the app', () => {
  const found = pagesAndScripts().filter(function (file) {
    return /sound-?switch|\bmute-?(?:btn|button|switch)|aria-label[='", ]+(?:Sound|Mute)\b/i.test(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  });
  assert.deepStrictEqual(found, []);
});
