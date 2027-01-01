const RAINBOW_PALETTE = typeof BLUE_FIFTEEN !== 'undefined' && BLUE_FIFTEEN.on ? BLUE_FIFTEEN.blues : [
  '#e53935',
  '#ff6d00',
  '#ffab00',
  '#43a047',
  '#1e88e5',
  '#8e24aa',
  '#d81b60',
  '#00897b',
  '#3949ab',
  '#f4511e'
];

// Every AudioContext created on the page, so we can suspend them all when the
// tab/app goes to the background (saves cycles and silences anything scheduled).
const audioContexts = [];

function suspendAllAudio() {
  audioContexts.forEach(function(ctx) {
    if (ctx && ctx.state === 'running' && ctx.suspend) {
      const p = ctx.suspend();
      if (p && typeof p.catch === 'function') p.catch(function() {});
    }
  });
}

document.addEventListener('visibilitychange', function() {
  if (document.hidden) suspendAllAudio();
});
window.addEventListener('pagehide', suspendAllAudio);

// iOS puts a bare AudioContext in the "ambient" audio session, which the
// iPad's silent mode mutes while the spoken prompts (system speech) carry on
// unaffected - so the child sees the ta-da but hears no chime. "playback" is
// the category speech already effectively enjoys.
try {
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
} catch (_) {}

const NOTE_ATTACK_SECONDS = 0.012;
const NOTE_LOOKAHEAD_SECONDS = 0.01;
const TAKE_OVER_SECONDS = 0.008;
const BELLS_LEVEL = 0.169;
const BELLS_FADE_SECONDS = 0.09;
const CHIME_BELLS_SECONDS = 0.45;
const FANFARE_BELLS_SECONDS = 1.55;

function playNote(line, note) {
  const osc = line.ctx.createOscillator();
  const gain = line.ctx.createGain();
  osc.type = note.type;
  osc.frequency.setValueAtTime(note.from, note.at);
  if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, note.at + note.glide);
  gain.gain.setValueAtTime(0, note.at);
  gain.gain.linearRampToValueAtTime(note.level, note.at + NOTE_ATTACK_SECONDS);
  gain.gain.setTargetAtTime(0, note.at + note.hold, note.fade);
  osc.connect(gain);
  gain.connect(line.out);
  osc.start(note.at);
  osc.stop(note.at + note.hold + note.fade * 7);
}

function createAudioFeedback() {
  let audioCtx = null;

  function ensureAudioCtx() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      audioContexts.push(audioCtx);
      readyBells();
    }
    return audioCtx;
  }

  // Stay suspended while backgrounded so nothing plays out of view; a real
  // interaction after returning resumes it. iOS also parks the context in its
  // own "interrupted" state (speech, Siri, a call), so anything short of
  // running gets nudged. Returns the resume promise, or null when there is
  // nothing to do.
  function resumeAudioCtx(ctx) {
    if (document.hidden || ctx.state === 'running') return null;
    return ctx.resume();
  }

  window.addEventListener('load', function() { window.setTimeout(ensureAudioCtx, 0); });

  function getAudioCtx() {
    const ctx = ensureAudioCtx();
    const resumed = resumeAudioCtx(ctx);
    if (resumed && typeof resumed.catch === 'function') resumed.catch(function() {});
    return ctx;
  }

  // resume() lands asynchronously (well over a second on iOS after a fresh
  // load), and the clock stands still until it does. Scheduling against that
  // frozen clock plays the sound late and clipped once the context wakes, so
  // notes are laid down only once it is actually running.
  let newestWaiting = null;

  function whenRunning(schedule) {
    const ctx = ensureAudioCtx();
    const resumed = resumeAudioCtx(ctx);
    if (resumed) {
      newestWaiting = schedule;
      resumed.then(function() {
        if (newestWaiting !== schedule) return;
        newestWaiting = null;
        schedule(ctx);
      }, function() {});
    } else if (ctx.state === 'running') schedule(ctx);
    return true;
  }

  const ringing = {};

  function playAlone(name, schedule) {
    whenRunning(function(ctx) {
      const line = { ctx: ctx, out: ctx.createGain() };
      line.out.connect(ctx.destination);
      if (ringing[name]) ringing[name].gain.setTargetAtTime(0, ctx.currentTime, TAKE_OVER_SECONDS);
      ringing[name] = line.out;
      schedule(line, ctx.currentTime + NOTE_LOOKAHEAD_SECONDS);
    });
  }

  function decode(data) {
    const ctx = ensureAudioCtx();
    return new Promise(function(resolve, reject) {
      const decoding = ctx.decodeAudioData(data, resolve, reject);
      if (decoding && typeof decoding.then === 'function') decoding.then(resolve, reject);
    });
  }

  let bellSound = null;

  function readyBells() {
    if (typeof SEASON === 'undefined' || !SEASON.bells) return;
    fetch('assets/bells/sleigh-bells.m4a')
      .then(function(answer) { return answer.arrayBuffer(); })
      .then(decode)
      .then(function(buffer) { bellSound = buffer; })
      .catch(function() {});
  }

  function ringBells(line, at, seconds) {
    if (!bellSound) return;
    const source = line.ctx.createBufferSource();
    const gain = line.ctx.createGain();
    source.buffer = bellSound;
    gain.gain.setValueAtTime(BELLS_LEVEL, at);
    gain.gain.setTargetAtTime(0, at + seconds, BELLS_FADE_SECONDS);
    source.connect(gain);
    gain.connect(line.out);
    source.start(at, 0, seconds + BELLS_FADE_SECONDS * 5);
  }

  function playChime() {
    playAlone('chime', function(line, at) {
      ringBells(line, at, CHIME_BELLS_SECONDS);
      [523.25, 659.25, 783.99].forEach(function(freq, index) {
        playNote(line, { type: 'sine', from: freq, at: at + index * 0.1, level: 0.15, hold: 0.08, fade: 0.02 });
      });
    });
  }

  function playBuzzer() {
    playAlone('buzzer', function(line, at) {
      playNote(line, { type: 'sawtooth', from: 200, at: at, level: 0.08, hold: 0.25, fade: 0.03 });
    });
  }

  // A C-major chord for "your clock matches" — C5, E5 and G5 together.
  //
  // It has to be a CHORD. An earlier pass replaced it with C5 plus its exact
  // octave and twelfth, on the theory that integer harmonics can't beat against
  // each other. They can't — but f, 2f and 3f are all the same note, so what
  // that bought was a measurement with no wobble in it and a single bell ding
  // where a celebration should be. Any future change here has to keep three
  // different pitches sounding at once.
  //
  // Two things about HOW it's scheduled are worth keeping, since the obvious
  // way to write it sounds bad on real hardware:
  //  - ONE start time, captured once with a little lookahead and shared by all
  //    three notes. Reading ctx.currentTime separately per note let them begin
  //    a fraction apart and smear the chord.
  //  - ONE envelope on a shared gain, ramped up over ~20ms rather than jumping
  //    to full volume. An instant jump is a step discontinuity — a click — and
  //    it lands exactly when all three notes start in phase.
  // Plus a guard so a match that flickers off and back can't stack two copies.
  let matchToneRingingUntil = 0;

  function playMatchTone() {
    whenRunning(function(ctx) {
      const start = ctx.currentTime + 0.02;
      if (start < matchToneRingingUntil) return;

      const attack = 0.02;
      const hold = 0.3;
      const decay = 0.23;
      const end = start + attack + hold + decay;
      // Three sines sum to ~3x this, matching the level the chord has always had.
      const peak = 0.08;
      // exponentialRamp can't touch zero, so the envelope starts and ends just
      // above silence rather than at it.
      const silence = 0.0001;

      const master = ctx.createGain();
      master.gain.setValueAtTime(silence, start);
      master.gain.exponentialRampToValueAtTime(peak, start + attack);
      master.gain.setValueAtTime(peak, start + attack + hold);
      master.gain.exponentialRampToValueAtTime(silence, end);
      master.connect(ctx.destination);

      [523.25, 659.25, 783.99].forEach(function(freq) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(master);
        osc.start(start);
        osc.stop(end + 0.02);
      });

      matchToneRingingUntil = end;
    });
  }

  // A soft, neutral two-note blip for "no match - your turn again". Quiet and
  // gentle so a missed memory flip never feels like a mistake (that is what the
  // buzzer is for, reserved for unforced errors).
  function playSoftTone() {
    playAlone('soft tone', function(line, at) {
      [494.0, 440.0].forEach(function(freq, index) {
        playNote(line, { type: 'sine', from: freq, at: at + index * 0.12, level: 0.05, hold: 0.05, fade: 0.03 });
      });
    });
  }

  // A big, bright fanfare for clearing a whole memory board - a rising run that
  // lands on a held major chord. Reserved for level-ups so it feels like a real
  // reward, distinct from the smaller per-match chime.
  function playFanfare() {
    playAlone('fanfare', function(line, at) {
      ringBells(line, at, FANFARE_BELLS_SECONDS);
      const run = [523.25, 659.25, 783.99, 1046.5];
      run.forEach(function(freq, index) {
        playNote(line, { type: 'triangle', from: freq, at: at + index * 0.11, level: 0.14, hold: 0.07, fade: 0.03 });
      });
      run.forEach(function(freq) {
        playNote(line, { type: 'sine', from: freq, at: at + run.length * 0.11 + 0.02, level: 0.1, hold: 0.5, fade: 0.06 });
      });
    });
  }

  function playStep() {
    playAlone('step', function(line, at) {
      playNote(line, { type: 'triangle', from: 587.33, at: at, level: 0.07, hold: 0.04, fade: 0.025 });
    });
  }

  function playHop() {
    playAlone('hop', function(line, at) {
      playNote(line, { type: 'sine', from: 330, to: 880, glide: 0.22, at: at, level: 0.09, hold: 0.2, fade: 0.04 });
    });
  }

  function playSnap() {
    playAlone('snap', function(line, at) {
      [587.33, 783.99].forEach(function(freq, index) {
        playNote(line, { type: 'sine', from: freq, at: at + index * 0.09, level: 0.06, hold: 0.04, fade: 0.03 });
      });
    });
  }

  function playBump() {
    playAlone('bump', function(line, at) {
      playNote(line, { type: 'sine', from: 180, to: 110, glide: 0.12, at: at, level: 0.16, hold: 0.06, fade: 0.03 });
    });
  }

  function woodTap(ctx, at, volume, modes) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.012), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    modes.forEach(function(mode) {
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.value = mode[0];
      filter.Q.value = mode[1];
      gain.gain.setValueAtTime(volume * mode[2], at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + mode[3]);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(at);
      source.stop(at + mode[3] + 0.02);
    });
  }

  function playClunk() {
    whenRunning(function(ctx) {
      const at = ctx.currentTime + 0.01;
      woodTap(ctx, at - 0.008, 0.25, [[3100, 3, 0.9, 0.012], [1700, 6, 2, 0.02]]);
      woodTap(ctx, at, 1, [[2400, 2, 0.9, 0.03], [680, 12, 5, 0.15], [1290, 10, 3, 0.1], [190, 9, 9, 0.4], [330, 10, 5, 0.3]]);
      woodTap(ctx, at + 0.1, 0.3, [[2800, 2, 0.9, 0.02], [760, 12, 5, 0.08], [1450, 10, 3, 0.06], [200, 9, 6, 0.16]]);
      woodTap(ctx, at + 0.17, 0.14, [[2900, 2, 0.9, 0.018], [810, 12, 5, 0.06], [1520, 10, 3, 0.05]]);
    });
  }

  function playKnock() {
    whenRunning(function(ctx) {
      const at = ctx.currentTime + 0.01;
      woodTap(ctx, at, 0.6, [[4200, 3, 1.4, 0.012], [3000, 4, 1.2, 0.025], [1150, 10, 5, 0.06], [2350, 9, 3, 0.04]]);
      woodTap(ctx, at + 0.045, 0.2, [[3600, 3, 1, 0.012], [1320, 10, 5, 0.035], [2600, 9, 3, 0.025]]);
      woodTap(ctx, at + 0.083, 0.09, [[3900, 3, 1, 0.01], [1240, 10, 5, 0.03]]);
    });
  }

  // A plucked string, a step up a scale that keeps climbing, so that joining the
  // dots of a picture or the parts of a letter makes a tune.
  function playPluck(step) {
    const scale = [0, 2, 4, 7, 9];
    whenRunning(function(ctx) {
      const at = ctx.currentTime;
      const note = 262 * Math.pow(2, (scale[step % 5] + 12 * (step < 15 ? Math.floor(step / 5) : 2)) / 12);
      [[1, 0.5, 0.17, 'triangle'], [2, 0.3, 0.06, 'sine'], [3, 0.12, 0.04, 'sine']].forEach(function(t) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = t[3];
        osc.frequency.value = note * t[0];
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(t[2], at + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + t[1]);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + t[1] + 0.02);
      });
    });
  }

  // `whenRunning` lets a game lay down sounds of its own on the same context.
  return { getAudioCtx, whenRunning, playAlone, decode, playChime, playBuzzer, playMatchTone, playSoftTone, playFanfare, playStep, playHop, playSnap, playBump, playClunk, playKnock, playPluck };
}

const TOUCHES_THAT_ALLOW_SOUND = ['touchend', 'mousedown', 'click'];

function onFirstTouchThatAllowsSound(fn) {
  function onTouch() {
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    TOUCHES_THAT_ALLOW_SOUND.forEach(function(name) { document.removeEventListener(name, onTouch, true); });
    fn();
  }
  TOUCHES_THAT_ALLOW_SOUND.forEach(function(name) { document.addEventListener(name, onTouch, { passive: true, capture: true }); });
}

function setupInteractionUnlock(callbacks = []) {
  onFirstTouchThatAllowsSound(function() {
    callbacks.forEach(function(callback) {
      try {
        callback();
      } catch (_) {}
    });

    try {
      if (window.speechSynthesis && window.speechSynthesis.getVoices) {
        window.speechSynthesis.getVoices();
      }
    } catch (_) {}
  });
}

const PX_PER_UNIT = { px: function() { return 1; }, vw: function() { return window.innerWidth / 100; }, vh: function() { return window.innerHeight / 100; } };
let confettiPieces = [];
let confettiSheet = null;
let confettiDrawnAt = 0;

function confettiPx(length) {
  return parseFloat(length) * PX_PER_UNIT[length.slice(-2)]();
}

function spawnConfetti(options = {}) {
  const {
    colors = ['#e53935', '#1e88e5', '#ffeb3b', '#43a047'],
    count = 60,
    originLeft = '50vw',
    originTop = '50vh',
    minSize = 8,
    sizeJitter = 14,
    minDistance = 40,
    distanceJitter = 55,
    minDuration = 1,
    durationJitter = 0.8,
    allowCircles = true
  } = options;
  // On a holiday it comes in the holiday's colors, some of it in its shapes, unless
  // the colors are what is being celebrated.
  const season = typeof SEASON !== 'undefined' && SEASON.on && !options.ownColors ? SEASON : null;
  const palette = season ? season.confetti : colors;
  // Whatever a right answer is in a game, this is what it always brings.
  if (typeof BLUE_FIFTEEN !== 'undefined') BLUE_FIFTEEN.goodOne();

  const x = confettiPx(originLeft);
  const y = confettiPx(originTop);
  for (let i = 0; i < count; i++) {
    const picture = season && i % 3 === 0 ? season.confettiPicture : null;
    const angle = Math.random() * Math.PI * 2;
    const distance = minDistance + Math.random() * distanceJitter;
    confettiPieces.push({
      x: x,
      y: y,
      across: Math.cos(angle) * distance * window.innerWidth / 100,
      down: Math.sin(angle) * distance * window.innerHeight / 100,
      turn: (Math.random() * 4 - 2) * Math.PI,
      size: (minSize + Math.random() * sizeJitter) * (picture ? 1.7 : 1),
      isRound: allowCircles && Math.random() > 0.5,
      color: palette[Math.floor(Math.random() * palette.length)],
      picture: picture,
      age: 0,
      seconds: minDuration + Math.random() * durationJitter
    });
  }
  if (confettiSheet) return;
  confettiSheet = document.createElement('canvas');
  confettiSheet.className = 'confetti';
  confettiSheet.width = window.innerWidth;
  confettiSheet.height = window.innerHeight;
  document.body.appendChild(confettiSheet);
  confettiDrawnAt = performance.now();
  requestAnimationFrame(drawConfettiSheet);
}

function drawConfettiSheet(now) {
  const passed = Math.max(0, now - confettiDrawnAt) / 1000;
  const pen = confettiSheet.getContext('2d');
  confettiDrawnAt = now;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, confettiSheet.width, confettiSheet.height);
  confettiPieces.forEach(function(piece) {
    piece.age += passed / piece.seconds;
    if (piece.age >= 1) return;
    const out = Math.sin(piece.age * Math.PI / 2);
    const turn = piece.turn * out;
    const half = piece.size / 2;
    pen.globalAlpha = 1 - out;
    pen.setTransform(Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), piece.x + piece.across * out + half, piece.y + piece.down * out + half);
    if (piece.picture) {
      pen.drawImage(piece.picture, -half, -half, piece.size, piece.size);
      return;
    }
    pen.fillStyle = piece.color;
    if (!piece.isRound) {
      pen.fillRect(-half, -half, piece.size, piece.size);
      return;
    }
    pen.beginPath();
    pen.arc(0, 0, half, 0, Math.PI * 2);
    pen.fill();
  });
  confettiPieces = confettiPieces.filter(function(piece) { return piece.age < 1; });
  if (confettiPieces.length) {
    requestAnimationFrame(drawConfettiSheet);
    return;
  }
  confettiSheet.remove();
  confettiSheet = null;
}

// Center with a full-viewport flexbox rather than a translate: the
// `emoji-pop` animation keyframes set `transform`, which would override an
// inline translate and leave the emoji anchored to the left edge (showing it
// off-center, to the right). Flex centering survives the animated transform.
const CENTER_EMOJI_STYLE = {
  left: '0',
  right: '0',
  top: '0',
  bottom: '0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '28vw'
};

function showCelebrationEmojis(options = {}) {
  const { emoji = typeof BLUE_FIFTEEN !== 'undefined' && BLUE_FIFTEEN.on ? '💙' : '🎉', durationMs = 1600 } = options;
  const el = document.createElement('div');
  el.className = 'celebration-emoji';
  el.textContent = emoji;
  Object.assign(el.style, CENTER_EMOJI_STYLE);
  document.body.appendChild(el);
  window.setTimeout(function() { el.remove(); }, durationMs);
}

function createThumbsDownController(options = {}) {
  const { emoji = '❌', durationMs = 1600 } = options;
  let current = null;

  function hide() {
    if (current) { current.remove(); current = null; }
  }

  function show() {
    hide();
    const node = document.createElement('div');
    node.className = 'celebration-emoji';
    node.textContent = emoji;
    Object.assign(node.style, CENTER_EMOJI_STYLE);
    document.body.appendChild(node);
    window.setTimeout(function() { if (current === node) current = null; node.remove(); }, durationMs);
    current = node;
  }

  return { hide, show };
}

// After a wrong pick in a pick-one quiz, the choices rest for as long as the big
// X is up: dimmed, and not tappable. Without it, three cards could be tapped in
// under a second — wrong, wrong, right — so guessing was always the quickest
// way to the confetti, and she learned to guess. Every game with a pick-one
// question uses this, so the rule is the same everywhere.
//
//   start(el, onEnd) - rest `el` (the row or grid of choices); onEnd runs when
//                      the choices come back, e.g. to say the question again
//   stop()           - bring them back now, without onEnd (new round, new mode)
//   isResting()      - for taps that don't go through the dimmed element
const WRONG_PAUSE_MS = 1600;

function createWrongPause() {
  let timer = null;
  let restingEl = null;

  function stop() {
    if (timer != null) {
      clearTimeout(timer);
      timer = null;
    }
    if (restingEl) {
      restingEl.classList.remove('choices-resting');
      restingEl = null;
    }
  }

  return {
    start: function(el, onEnd) {
      stop();
      restingEl = el;
      if (el) el.classList.add('choices-resting');
      timer = setTimeout(function() {
        timer = null;
        stop();
        if (onEnd) onEnd();
      }, WRONG_PAUSE_MS);
    },
    stop: stop,
    isResting: function() { return timer != null; }
  };
}
