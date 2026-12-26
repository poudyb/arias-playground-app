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
SOUND_SWITCH.onSilence(suspendAllAudio);

// iOS puts a bare AudioContext in the "ambient" audio session, which the
// iPad's silent mode mutes while the spoken prompts (system speech) carry on
// unaffected - so the child sees the ta-da but hears no chime. "playback" is
// the category speech already effectively enjoys.
try {
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
} catch (_) {}

function createAudioFeedback() {
  let audioCtx = null;

  function ensureAudioCtx() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      audioContexts.push(audioCtx);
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
  function whenRunning(schedule) {
    if (!SOUND_SWITCH.mayPlay()) return false;
    const ctx = ensureAudioCtx();
    const resumed = resumeAudioCtx(ctx);
    if (resumed) resumed.then(function() { schedule(ctx); }, function() {});
    else if (ctx.state === 'running') schedule(ctx);
    return true;
  }

  function decode(data) {
    const ctx = ensureAudioCtx();
    return new Promise(function(resolve, reject) {
      const decoding = ctx.decodeAudioData(data, resolve, reject);
      if (decoding && typeof decoding.then === 'function') decoding.then(resolve, reject);
    });
  }

  // A shake of sleigh bells over the top of a happy sound, at Christmas.
  function ringBells(ctx, at, shakes) {
    if (typeof SEASON === 'undefined' || !SEASON.bells) return;
    for (let i = 0; i < shakes; i++) {
      [2637, 3520, 4699, 6272].forEach(function(freq, k) {
        const start = at + i * 0.13 + k * 0.004;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq * (1 + (i % 2) * 0.012);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime((i % 2 ? 0.012 : 0.02) / (1 + k * 0.4), start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.26);
      });
    }
  }

  function playChime() {
    whenRunning(function(ctx) {
      ringBells(ctx, ctx.currentTime + 0.05, 4);
      [523.25, 659.25, 783.99].forEach(function(freq, index) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.value = 0.15;
        gain.gain.setTargetAtTime(0, ctx.currentTime + index * 0.1 + 0.08, 0.02);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + index * 0.1);
        osc.stop(ctx.currentTime + index * 0.1 + 0.2);
      });
    });
  }

  function playBuzzer() {
    whenRunning(function(ctx) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 200;
      gain.gain.value = 0.08;
      gain.gain.setTargetAtTime(0, ctx.currentTime + 0.25, 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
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
    whenRunning(function(ctx) {
      [494.0, 440.0].forEach(function(freq, index) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.value = 0.05;
        gain.gain.setTargetAtTime(0, ctx.currentTime + index * 0.12 + 0.05, 0.03);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + index * 0.12);
        osc.stop(ctx.currentTime + index * 0.12 + 0.2);
      });
    });
  }

  function playSoundOn() {
    whenRunning(function(ctx) {
      [523.25, 783.99].forEach(function(freq, index) {
        const at = ctx.currentTime + index * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.09, at + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 0.32);
      });
    });
  }

  // A big, bright fanfare for clearing a whole memory board - a rising run that
  // lands on a held major chord. Reserved for level-ups so it feels like a real
  // reward, distinct from the smaller per-match chime.
  function playFanfare() {
    whenRunning(function(ctx) {
      ringBells(ctx, ctx.currentTime + 0.1, 10);
      const run = [523.25, 659.25, 783.99, 1046.5];
      run.forEach(function(freq, index) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.value = 0.14;
        gain.gain.setTargetAtTime(0, ctx.currentTime + index * 0.11 + 0.07, 0.03);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + index * 0.11);
        osc.stop(ctx.currentTime + index * 0.11 + 0.22);
      });
      const chordStart = ctx.currentTime + run.length * 0.11 + 0.02;
      [523.25, 659.25, 783.99, 1046.5].forEach(function(freq) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.value = 0.1;
        gain.gain.setTargetAtTime(0, chordStart + 0.5, 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(chordStart);
        osc.stop(chordStart + 0.95);
      });
    });
  }

  function playStep() {
    whenRunning(function(ctx) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 587.33;
      gain.gain.value = 0.07;
      gain.gain.setTargetAtTime(0, ctx.currentTime + 0.04, 0.025);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    });
  }

  function playHop() {
    whenRunning(function(ctx) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(330, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.22);
      gain.gain.value = 0.09;
      gain.gain.setTargetAtTime(0, ctx.currentTime + 0.2, 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    });
  }

  function playBump() {
    whenRunning(function(ctx) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.12);
      gain.gain.value = 0.16;
      gain.gain.setTargetAtTime(0, ctx.currentTime + 0.06, 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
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

  SOUND_SWITCH.onSound(playSoundOn);

  // `whenRunning` lets a game lay down sounds of its own on the same context.
  return { getAudioCtx, whenRunning, decode, playChime, playBuzzer, playMatchTone, playSoftTone, playFanfare, playStep, playHop, playBump, playClunk, playKnock, playPluck };
}

function setupInteractionUnlock(callbacks = []) {
  let unlocked = false;

  function once() {
    if (unlocked) return;
    unlocked = true;
    document.removeEventListener('touchstart', once, true);
    document.removeEventListener('pointerdown', once, true);
    document.removeEventListener('click', once, true);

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
  }

  document.addEventListener('touchstart', once, { passive: true, capture: true });
  document.addEventListener('pointerdown', once, { passive: true, capture: true });
  document.addEventListener('click', once, { capture: true });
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
  window.dispatchEvent(new Event('rightanswer'));

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'confetti';
    const size = minSize + Math.random() * sizeJitter;
    const duration = minDuration + Math.random() * durationJitter;
    const angle = Math.random() * Math.PI * 2;
    const distance = minDistance + Math.random() * distanceJitter;

    el.style.width = size + 'px';
    el.style.height = size + 'px';
    if (allowCircles && Math.random() > 0.5) el.style.borderRadius = '50%';
    el.style.background = palette[Math.floor(Math.random() * palette.length)];
    if (season && season.confettiPicture && i % 3 === 0) {
      el.style.width = el.style.height = size * 1.7 + 'px';
      el.style.borderRadius = '0';
      el.style.background = season.confettiPicture + ' center / contain no-repeat';
    }
    el.style.left = originLeft;
    el.style.top = originTop;
    el.style.setProperty('--tx', Math.cos(angle) * distance + 'vw');
    el.style.setProperty('--ty', Math.sin(angle) * distance + 'vh');
    el.style.setProperty('--rot', Math.random() * 720 - 360 + 'deg');
    el.style.setProperty('--duration', duration + 's');
    document.body.appendChild(el);
    window.setTimeout(function() { el.remove(); }, duration * 1000 + 80);
  }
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
