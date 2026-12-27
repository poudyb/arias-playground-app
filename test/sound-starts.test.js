'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SHORTEST_ATTACK_SECONDS = 0.004;
const NEARLY_SILENT = 0.001;
const FEEDBACK = fs.readFileSync(path.join(__dirname, '..', 'shared', 'feedback.js'), 'utf8');
const COME_ALIVE = fs.readFileSync(path.join(__dirname, '..', 'shared', 'come-alive.js'), 'utf8');

function recordingParam() {
  const events = [];
  const record = function (kind) { return function (value, at) { events.push({ kind: kind, value: value, at: at }); }; };
  return {
    value: 0, events: events,
    setValueAtTime: record('set'), linearRampToValueAtTime: record('ramp'),
    exponentialRampToValueAtTime: record('ramp'), setTargetAtTime: record('fade')
  };
}

function recordingContext() {
  const ctx = { state: 'running', currentTime: 3, sampleRate: 8000, destination: { name: 'speaker' }, sources: [], linked: [] };
  function node(kind) {
    return { kind: kind, frequency: recordingParam(), gain: recordingParam(), Q: {}, playbackRate: {},
      connect: function (to) { this.to = to; }, start: function (at) { this.startsAt = at; }, stop: function () {} };
  }
  ctx.createOscillator = function () { const osc = node('oscillator'); ctx.sources.push(osc); return osc; };
  ctx.createGain = function () { const gain = node('gain'); if (!gain.gain.value) gain.gain.value = 1; return gain; };
  ctx.createBufferSource = function () { return node('buffer'); };
  ctx.createBiquadFilter = function () { return node('filter'); };
  ctx.createBuffer = function (channels, length) { const data = new Float32Array(length); return { getChannelData: function () { return data; } }; };
  return ctx;
}

function loadSounds() {
  const ctx = recordingContext();
  const window = { addEventListener: function () {}, AudioContext: function () { return ctx; } };
  const page = vm.createContext({ window: window, document: { hidden: false, addEventListener: function () {} }, navigator: {}, console: console });
  vm.runInContext(FEEDBACK + '\n' + COME_ALIVE + '\nthis.feedback = createAudioFeedback(); this.alive = createAliveSounds(this.feedback);', page);
  const sounds = Object.keys(page.feedback).filter(function (name) { return /^play/.test(name) && name !== 'playAlone'; })
    .map(function (name) { return { name: name, play: function () { page.feedback[name](0); } }; });
  const made = Array.from(COME_ALIVE.matchAll(/^    (\w+): function\(line, at/gm), function (match) { return match[1]; });
  return { ctx: ctx, all: sounds.concat(made.map(function (name) { return { name: name, play: function () { page.alive(name); } }; })) };
}

function envelopeOf(osc) {
  let node = osc.to;
  while (node && node.kind === 'filter') node = node.to;
  const steersAnotherSound = node && node.to && !node.to.kind && !node.to.name;
  return node && node.kind === 'gain' && !steersAnotherSound ? node.gain : null;
}

test('every note swells up from silence, because one that starts loud clicks', () => {
  const { ctx, all } = loadSounds();
  assert.ok(all.length > 35, all.length + ' sounds');
  all.forEach((sound) => {
    ctx.sources.length = 0;
    sound.play();
    ctx.sources.forEach((osc) => {
      const gain = envelopeOf(osc);
      if (!gain) return;
      if (gain.events.length === 0) return assert.fail(sound.name + ' has a note with no envelope');
      const first = gain.events[0];
      assert.ok(first.kind === 'set' && first.value <= NEARLY_SILENT, sound.name + ' starts at ' + (first.kind === 'set' ? first.value : gain.value));
      const loud = gain.events.find((event) => event.kind !== 'fade' && event.value > NEARLY_SILENT);
      assert.ok(loud.at - osc.startsAt >= SHORTEST_ATTACK_SECONDS, sound.name + ' is loud after ' + (loud.at - osc.startsAt) * 1000 + ' ms');
    });
  });
});

test('a sound that comes again takes over from itself instead of playing twice at once', () => {
  ['playStep', 'playChime', 'playFanfare', 'playBump', 'playBuzzer', 'playHop', 'playSoftTone', 'pop', 'boing', 'splash', 'twinkle'].forEach((name) => {
    const { ctx, all } = loadSounds();
    const outs = [];
    const createGain = ctx.createGain;
    ctx.createGain = function () {
      const gain = createGain();
      gain.connect = function (to) { this.to = to; if (to === ctx.destination) outs.push(this); };
      return gain;
    };
    const sound = all.find((s) => s.name === name);
    sound.play();
    sound.play();
    assert.strictEqual(outs.length, 2, name + ' goes to the speaker ' + outs.length + ' times');
    assert.deepStrictEqual(outs.map((out) => out.gain.events.map((event) => [event.kind, event.value])), [[['fade', 0]], []], name);
  });
});

test('sounds asked for before the device allows any do not all play at once when it does', async () => {
  const { ctx, all } = loadSounds();
  let allow;
  const allowed = new Promise(function (resolve) { allow = resolve; });
  ctx.state = 'suspended';
  ctx.resume = function () { return allowed; };
  ['playChime', 'playBuzzer', 'boing', 'playHop'].forEach((name) => { all.find((s) => s.name === name).play(); });
  assert.strictEqual(ctx.sources.length, 0);
  ctx.state = 'running';
  allow();
  await allowed;
  await null;
  const heard = ctx.sources.length;
  ctx.sources.length = 0;
  all.find((s) => s.name === 'playHop').play();
  assert.strictEqual(heard, ctx.sources.length);
});
