'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SPEAKS = /\b(?:speakText|speakSequence|say|sayIntro)\(\s*|\bsay:\s*|_LINE\s*=\s*/g;
const NARRATES = [
  /^['"`\[\s]*Yes!/, /^['"`\[\s]*(?:Wow|Yum|Yuck|Look|Great)\b/, /^['"`\[\s]*(?:That|It)\\?['\u2019]s\b/, /\bYou (?:made|wrote|put|found|caught|drew)\b/,
  /\bStart at\b/, /\bwoke up\b/, /\bStill hungry\b/, /\bToo many\b/, /\bWalk and jump\b/, /\bEverybody is\b/
];

const STAYS = [/That\\?'s you!/, /^'You made ' \+ madeName\(figure\.name\) \+ '!'/];

function lineAt(source, from) {
  const end = source.indexOf('\n', from);
  return source.slice(from, end < 0 ? source.length : end);
}

test('the voice says what to do or names a thing, and never tells her what just happened', () => {
  const found = ['scripts', 'shared', 'data'].flatMap(function (folder) {
    return fs.readdirSync(path.join(ROOT, folder)).filter(function (name) { return name.endsWith('.js'); }).flatMap(function (name) {
      const source = fs.readFileSync(path.join(ROOT, folder, name), 'utf8');
      return Array.from(source.matchAll(SPEAKS), function (match) { return lineAt(source, match.index + match[0].length); })
        .filter(function (line) { return NARRATES.some(function (pattern) { return pattern.test(line); }) && !STAYS.some(function (pattern) { return pattern.test(line); }); })
        .map(function (line) { return folder + '/' + name + '  ' + line.trim().slice(0, 100); });
    });
  });
  assert.deepStrictEqual(found, []);
});

test('a finished picture is named in a whole sentence, with the right a or an', () => {
  ['scripts/dots-page.js', 'scripts/tangram-page.js'].forEach(function (name) {
    assert.match(fs.readFileSync(path.join(ROOT, name), 'utf8'), /speakText\('You made ' \+ madeName\(figure\.name\) \+ '!'/, name);
  });
  const { madeName } = require('../shared/come-alive.js');
  assert.deepStrictEqual(['rocket', 'elephant', 'octopus', 'Christmas tree'].map(madeName), ['a rocket', 'an elephant', 'an octopus', 'a Christmas tree']);
});
