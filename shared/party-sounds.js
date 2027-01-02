function createPartySounds(audio) {
  function lift(semitones) {
    return Math.pow(2, (Math.random() * 2 - 1) * semitones / 12);
  }

  function swell(line, at, level, attack, hold, fade) {
    const gain = line.ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.setTargetAtTime(0, at + attack + hold, fade);
    gain.connect(line.out);
    return gain;
  }

  function tone(line, into, type, from, at, seconds, to) {
    const osc = line.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + seconds * 0.35);
    osc.connect(into);
    osc.start(at);
    osc.stop(at + seconds);
    return osc;
  }

  function filter(line, into, type, hertz, sharp) {
    const shaper = line.ctx.createBiquadFilter();
    shaper.type = type;
    shaper.frequency.value = hertz;
    shaper.Q.value = sharp;
    shaper.connect(into);
    return shaper;
  }

  let hiss = null;
  function noise(line, into, at, seconds) {
    if (!hiss) {
      hiss = line.ctx.createBuffer(1, line.ctx.sampleRate * 2, line.ctx.sampleRate);
      const samples = hiss.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = line.ctx.createBufferSource();
    source.buffer = hiss;
    source.connect(into);
    source.start(at, Math.random() * 0.5, seconds);
  }

  function blower() {
    audio.playAlone('blower', function(line, at) {
      const pitch = 415 * lift(3);
      const out = swell(line, at, 0.2, 0.03, 0.5, 0.05);
      const nose = filter(line, out, 'bandpass', 1250, 1.1);
      const body = filter(line, out, 'lowpass', 900, 0.7);
      [nose, body].forEach(function(into) {
        const reed = tone(line, into, 'sawtooth', pitch * 0.72, at, 0.85, pitch);
        const flutter = line.ctx.createOscillator();
        const depth = line.ctx.createGain();
        flutter.frequency.value = 27;
        depth.gain.value = pitch * 0.035;
        flutter.connect(depth);
        depth.connect(reed.frequency);
        flutter.start(at);
        flutter.stop(at + 0.85);
      });
      noise(line, filter(line, swell(line, at, 0.035, 0.02, 0.4, 0.06), 'highpass', 2600, 0.5), at, 0.8);
    });
  }

  function bell() {
    audio.playAlone('bell', function(line, at) {
      const pitch = 392 * lift(1);
      [0, 0.52, 1.04].forEach(function(after, stroke) {
        const hit = at + after;
        [[0.5, 0.05, 1.1], [1, 0.1, 0.8], [1.19, 0.06, 0.6], [1.5, 0.045, 0.5], [2, 0.07, 0.42], [2.74, 0.035, 0.22], [4.1, 0.02, 0.1]].forEach(function(partial) {
          const out = swell(line, hit, partial[1] * (1 - stroke * 0.18), 0.004, 0.01, partial[2]);
          tone(line, out, 'sine', pitch * partial[0], hit, partial[2] * 5);
        });
      });
    });
  }

  function clink() {
    audio.playAlone('clink', function(line, at) {
      [[2093 * lift(1), 0.3], [2637 * lift(1), 0.325]].forEach(function(glass) {
        [[1, 0.09, 0.3], [2.32, 0.05, 0.16], [4.25, 0.022, 0.07]].forEach(function(partial) {
          const hit = at + glass[1];
          tone(line, swell(line, hit, partial[1], 0.002, 0.004, partial[2]), 'sine', glass[0] * partial[0], hit, partial[2] * 6);
        });
      });
      for (let i = 0; i < 9; i++) {
        const fizz = at + 0.5 + i * 0.07 + Math.random() * 0.04;
        tone(line, swell(line, fizz, 0.022, 0.004, 0.012, 0.012), 'sine', 700 + Math.random() * 900, fizz, 0.09, 1500 + Math.random() * 900);
      }
    });
  }

  function drum() {
    audio.playAlone('drum', function(line, at) {
      const strokes = 22;
      for (let i = 0; i < strokes; i++) {
        const u = i / (strokes - 1);
        const hit = at + u * 1.05;
        const loud = 0.05 + 0.13 * u * u;
        noise(line, filter(line, swell(line, hit, loud, 0.002, 0.006, 0.022), 'bandpass', 2100, 0.6), hit, 0.14);
        tone(line, swell(line, hit, loud * 0.9, 0.002, 0.008, 0.03), 'triangle', 205, hit, 0.2, 165);
      }
      const end = at + 1.14;
      tone(line, swell(line, end, 0.34, 0.003, 0.03, 0.1), 'sine', 130, end, 0.7, 58);
      noise(line, filter(line, swell(line, end, 0.14, 0.003, 0.03, 0.38), 'highpass', 4200, 0.4), end, 1.45);
    });
  }

  function trumpet() {
    audio.playAlone('trumpet', function(line, at) {
      const key = lift(2);
      [[392, 0, 0.1], [523.25, 0.17, 0.1], [659.25, 0.34, 0.1], [783.99, 0.51, 0.62]].forEach(function(note) {
        const hit = at + note[1];
        const out = swell(line, hit, 0.1, 0.03, note[2], 0.05);
        const brass = filter(line, out, 'lowpass', 700, 1.2);
        brass.frequency.setValueAtTime(700, hit);
        brass.frequency.linearRampToValueAtTime(3100, hit + 0.06);
        brass.frequency.setTargetAtTime(1900, hit + 0.08, 0.1);
        [0.997, 1.003].forEach(function(apart) { tone(line, brass, 'sawtooth', note[0] * key * apart, hit, note[2] + 0.4); });
      });
    });
  }

  return { blower: blower, bell: bell, clink: clink, drum: drum, trumpet: trumpet };
}
