'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { soundIsOn, rememberSound } = require('../shared/sound-switch.js');

const ROOT = path.join(__dirname, '..');
const NOT_PART_OF_THE_APP = ['.git', 'e2e', 'e2e-proof', 'node_modules', 'test'];
const SOUND_GATES = [path.join('shared', 'speech.js'), path.join('shared', 'feedback.js')];
const UNLOCKS_AUDIO = 'setupInteractionUnlock([function() { audio.getAudioCtx(); }]);';
const PLAYS_SOUND = /speechSynthesis|SpeechSynthesisUtterance|AudioContext|getAudioCtx|\bnew Audio\b|<audio\b|<video\b|createElement\(\s*['"`](?:audio|video)/g;

function memoryStorage(entries) {
  const kept = new Map(Object.entries(entries || {}));
  return {
    getItem: function (key) { return kept.has(key) ? kept.get(key) : null; },
    setItem: function (key, value) { kept.set(key, String(value)); }
  };
}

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

function functionBody(source, name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notStrictEqual(start, -1, name + ' is missing');
  const next = source.slice(start + 1).search(/\n\s*function \w+\(/);
  return next === -1 ? source.slice(start) : source.slice(start, start + 1 + next);
}

test('sound is on until it is switched off, and stays how it was left', () => {
  const storage = memoryStorage();
  assert.strictEqual(soundIsOn(storage), true);
  rememberSound(storage, false);
  assert.strictEqual(soundIsOn(storage), false);
  rememberSound(storage, true);
  assert.strictEqual(soundIsOn(storage), true);
});

test('sound stays on when storage cannot be read', () => {
  const broken = { getItem: function () { throw new Error('blocked'); }, setItem: function () { throw new Error('blocked'); } };
  assert.strictEqual(soundIsOn(broken), true);
  assert.doesNotThrow(function () { rememberSound(broken, false); });
});

test('speech and every Web Audio sound ask the sound switch first', () => {
  const speech = fs.readFileSync(path.join(ROOT, 'shared', 'speech.js'), 'utf8');
  const feedback = fs.readFileSync(path.join(ROOT, 'shared', 'feedback.js'), 'utf8');
  assert.match(functionBody(feedback, 'whenRunning'), /if \(!SOUND_SWITCH\.mayPlay\(\)\) return/);
  assert.match(functionBody(speech, 'voiceNow'), /SOUND_SWITCH\.isOn\(\)/);
  const handsOver = Array.from(speech.matchAll(/([\w.]+)\.speak\(/g), function (match) { return match[1]; });
  assert.deepStrictEqual(handsOver, ['voice', 'QUIET_VOICE']);
  assert.match(functionBody(speech, 'handToVoice'), /const voice = voiceNow\(\);[\s\S]*voice\.speak\(utterance\)/);
});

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
