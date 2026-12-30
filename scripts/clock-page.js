const SVG_NS = 'http://www.w3.org/2000/svg';

// SEGMENTS_FOR_DIGIT, the segment-slot constants (ALL_SEGMENTS,
// LEADING_HOUR_SEGMENTS, CLOCK_SLOTS), the Match board helpers
// (targetSegmentsForTime, startingBoardSegments, isMistakenTap) and the
// number/time wording helpers (numberToWords, timeToWords, formatTwo,
// get12Hour) live in shared/clock-logic.js so they can be unit-tested; this
// script is loaded after it and uses them as globals.

// 7-segment geometry on a 60x100 grid. Every segment is the same thickness (8)
// and there's a uniform mitred gap (G=2) between all of them — at the outer
// corners, around the middle bar `g`, and between the stacked verticals — so it
// reads like a real LED display. (Previously the corners touched with no gap
// while the middle bar floated with a much larger gap on all four sides.)
const SEGMENT_POLYGONS = {
  a: '14,4 46,4 50,8 46,12 14,12 10,8',
  b: '48,14 52,10 56,14 56,44 52,48 48,44',
  c: '48,56 52,52 56,56 56,86 52,90 48,86',
  d: '14,88 46,88 50,92 46,96 14,96 10,92',
  e: '4,56 8,52 12,56 12,86 8,90 4,86',
  f: '4,14 8,10 12,14 12,44 8,48 4,44',
  g: '14,46 46,46 50,50 46,54 14,54 10,50'
};

const SEGMENT_HIT_POLYGONS = {
  a: '0,0 60,0 46,14 14,14',
  b: '60,0 60,45 40,45 40,14 46,14',
  c: '60,55 60,100 46,86 40,86 40,55',
  d: '0,100 14,86 46,86 60,100',
  e: '0,55 20,55 20,86 14,86 0,100',
  f: '0,0 14,14 20,14 20,45 0,45',
  g: '0,45 60,45 60,55 0,55'
};

const SEG_LABELS = {
  a: 'top',
  b: 'top right',
  c: 'bottom right',
  d: 'bottom',
  e: 'bottom left',
  f: 'top left',
  g: 'middle'
};

const POSITION_LABELS = {
  h1: 'hours tens',
  h2: 'hours ones',
  m1: 'minutes tens',
  m2: 'minutes ones'
};

const CONFETTI_HEX = ['#ff7043', '#ffb74d', '#80deea', '#64b5f6', '#ba68c8', '#aed581'];
const CLOCK_SESSION_KEY = 'ariaClockSession';
const CLOCK_MODES = ['watch', 'match', 'quiz', 'next'];

// Where Match currently sits on the ladder in shared/clock-logic.js: three
// clean boards climb a rung, two scrappy ones drop back. Demoting is quicker
// than promoting on purpose — a child who is struggling should land on the
// rung that helps, quickly. Remembered between visits, and never spelled out
// to her: the board just behaves differently.
const matchLadder = createLadderProgression({
  storageKey: 'ariaClockMatchRung',
  rungs: MATCH_RUNGS.length,
  promoteAfter: 3,
  demoteAfter: 2
});

// Quiz and Next each climb a ladder of their own (QUIZ_RUNGS and NEXT_RUNGS in
// shared/clock-logic.js) on the same terms as Match: three clean rounds up,
// two with a wrong tap down, and a round she only got after the hint flashed
// passes through. Read only when a round starts, never shown to her.
const quizLadder = createLadderProgression({
  storageKey: 'ariaClockQuizRung',
  rungs: QUIZ_RUNGS.length,
  promoteAfter: 3,
  demoteAfter: 2
});
const nextLadder = createLadderProgression({
  storageKey: 'ariaClockNextRung',
  rungs: NEXT_RUNGS.length,
  promoteAfter: 3,
  demoteAfter: 2
});

// How long a finished board holds its celebration before it becomes the next
// minute's board. Without it a match landing a moment before the minute turns
// would lose its glow mid-chime.
const MATCH_REFILL_DELAY_MS = 1200;
const MATCH_CHEER_MS = 2000;

// On the nudging rungs the marks aren't permanent: they swell up for about a
// second, then fade back out, and come round again while she's still stuck.
const MATCH_NUDGE_HOLD_MS = 1100;
const MATCH_NUDGE_EVERY_MS = 4000;
// A young child staring at a clock and thinking is not stuck. Give her a good
// while longer than the quiz nudge does before stepping in.
const MATCH_NUDGE_IDLE_MS = 12000;

// How long the star over a digit she has just finished stays up. Matches the
// digit-star-rise animation in clock.css; the star is removed on a timer
// rather than on animationend, which never fires under reduced motion.
const DIGIT_STAR_MS = 1000;

// `segNames` limits which segments this digit is built with. The leading hour
// only needs the right-hand third of the normal digit grid, including its tap
// targets in Match mode, so crop away the unused space as well as the segments.
function createDigitSvg(segNames) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  const isLeadingHour = segNames === LEADING_HOUR_SEGMENTS;
  svg.setAttribute('viewBox', isLeadingHour ? '40 0 20 100' : '0 0 60 100');
  svg.setAttribute('class', 'clock-digit-svg' + (isLeadingHour ? ' clock-digit-svg--leading' : ''));
  svg.setAttribute('aria-hidden', 'true');
  (segNames || ALL_SEGMENTS).forEach(function(seg) {
    const poly = document.createElementNS(SVG_NS, 'polygon');
    poly.setAttribute('points', SEGMENT_POLYGONS[seg]);
    poly.setAttribute('class', 'seg seg-' + seg);
    poly.setAttribute('data-seg', seg);
    svg.appendChild(poly);
  });
  return svg;
}

function setDigitState(svgEl, segmentSet) {
  const segs = svgEl.querySelectorAll('.seg');
  for (let i = 0; i < segs.length; i++) {
    const name = segs[i].getAttribute('data-seg');
    const isOn = segmentSet instanceof Set ? segmentSet.has(name) : segmentSet.indexOf(name) !== -1;
    if (isOn) segs[i].classList.add('on');
    else segs[i].classList.remove('on');
  }
}

function renderDigit(svgEl, value) {
  setDigitState(svgEl, SEGMENTS_FOR_DIGIT[value] || []);
}

function createColonEl() {
  const colon = document.createElement('span');
  colon.className = 'clock-colon';
  const top = document.createElement('span');
  top.className = 'clock-colon__dot';
  const bottom = document.createElement('span');
  bottom.className = 'clock-colon__dot';
  colon.appendChild(top);
  colon.appendChild(bottom);
  return colon;
}

function buildClockFace(opts) {
  const face = document.createElement('div');
  face.className = 'clock-face' + (opts.sizeClass ? ' ' + opts.sizeClass : '');
  const slots = {};
  const colons = [];

  ['h1', 'h2'].forEach(function(name) {
    const svg = createDigitSvg(name === 'h1' ? LEADING_HOUR_SEGMENTS : null);
    svg.setAttribute('data-pos', name);
    face.appendChild(svg);
    slots[name] = svg;
  });

  const colon1 = createColonEl();
  face.appendChild(colon1);
  colons.push(colon1);

  ['m1', 'm2'].forEach(function(name) {
    const svg = createDigitSvg();
    svg.setAttribute('data-pos', name);
    face.appendChild(svg);
    slots[name] = svg;
  });

  if (opts.showSeconds) {
    const colon2 = createColonEl();
    colon2.classList.add('clock-colon--dim');
    face.appendChild(colon2);
    colons.push(colon2);
    ['s1', 's2'].forEach(function(name) {
      const svg = createDigitSvg();
      svg.setAttribute('data-pos', name);
      svg.classList.add('clock-digit-svg--dim');
      face.appendChild(svg);
      slots[name] = svg;
    });
  }

  face._slots = slots;
  face._colons = colons;
  return face;
}

function renderClockTime(face, h, m, s, opts) {
  const slots = face._slots;
  const mm = formatTwo(m);
  if (h < 10) {
    setDigitState(slots.h1, []);
    renderDigit(slots.h2, h);
  } else {
    renderDigit(slots.h1, Math.floor(h / 10));
    renderDigit(slots.h2, h % 10);
  }
  renderDigit(slots.m1, Number(mm[0]));
  renderDigit(slots.m2, Number(mm[1]));
  if (slots.s1 && slots.s2 && s != null) {
    const ss = formatTwo(s);
    renderDigit(slots.s1, Number(ss[0]));
    renderDigit(slots.s2, Number(ss[1]));
  }

  if (opts && opts.colorCycling) {
    const mf = opts.msFraction || 0;
    const secondsVal = s == null ? 0 : s;
    const hue = ledHueFor(h, m, secondsVal, mf);
    slots.h1.style.setProperty('--led-hue', String(hue));
    slots.h2.style.setProperty('--led-hue', String(hue));
    slots.m1.style.setProperty('--led-hue', String(hue));
    slots.m2.style.setProperty('--led-hue', String(hue));
    if (slots.s1) slots.s1.style.setProperty('--led-hue', String(hue));
    if (slots.s2) slots.s2.style.setProperty('--led-hue', String(hue));
    const colonOpacity = colonOpacityFor(secondsVal, mf);
    face._colons.forEach(function(c) {
      c.style.setProperty('--colon-opacity', String(colonOpacity));
      // Drive the colon's color from the same hue as the digits so it stays in
      // sync as the running clock cycles colors (--led-hue inherits to the dots).
      c.style.setProperty('--led-hue', String(hue));
    });
  }
}

// ledHueFor (the running clock's drifting colour) lives in shared/clock-logic.js.

// How far into the shared one-second beat everything currently is. Both
// moving marks on the Match board run to it — the red swap and the yellow
// breathing — so it must match the seg-wrong-swap and seg-missing-breathe
// durations in clock.css.
const MARK_BEAT_MS = 1000;

function markBeatOffset() {
  return '-' + ((performance.now() % MARK_BEAT_MS) / 1000).toFixed(3) + 's';
}

// The running clock's colon fades in and out once a second. Match mode reads
// the same value so the copy below blinks on the same beat.
function colonOpacityFor(s, msFraction) {
  const phase = ((s % 2) + (msFraction || 0)) / 2;
  return 0.35 + 0.65 * Math.abs(Math.cos(phase * Math.PI));
}

function setsEqual(a, b) {
  if (a.size !== b.size) return false;
  let equal = true;
  a.forEach(function(x) { if (!b.has(x)) equal = false; });
  return equal;
}

function sameClockTime(a, b) { return a.h === b.h && a.m === b.m; }

function keyForTime(h, m) { return h + ':' + (m < 10 ? '0' + m : m); }

function parseTimeKey(key) {
  const parts = key.split(':');
  return { h: parseInt(parts[0], 10), m: parseInt(parts[1], 10) };
}

const appMain = document.getElementById('app-main');
const audio = createAudioFeedback();
const thumbsDown = createThumbsDownController();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

let currentMode = null;
let tickId = null;
let activeMode = null;

function startTickLoop(onTick) {
  stopTickLoop();
  function tick() {
    const now = new Date();
    onTick(now);
  }
  tick();
  tickId = setInterval(tick, 200);
}

function stopTickLoop() {
  if (tickId != null) {
    clearInterval(tickId);
    tickId = null;
  }
}

function realClockOpts(now) {
  return { colorCycling: true, msFraction: now.getMilliseconds() / 1000 };
}

function renderTimePill(pill, key) {
  const parsed = parseTimeKey(key);
  const face = buildClockFace({ showSeconds: false, sizeClass: 'clock-face--off' });
  renderClockTime(face, parsed.h, parsed.m, null, {});
  pill.appendChild(face);
}

function buildModeBody(intro, struggled, struggledLabel, note) {
  const body = createIntroBody(intro);
  if (note) appendBodyNote(body, note);
  if (struggled.length > 0) {
    appendBodyNote(body, struggledLabel).style.fontWeight = '600';
    body.appendChild(createPillWrap(struggled, renderTimePill));
  }
  return body;
}

function renderSummary(board, stats) {
  if (stats.usedMatch) {
    const rung = matchRung(matchLadder.getRung());
    const intro = stats.matchSuccesses > 0
      ? 'You matched the clock ' + stats.matchSuccesses + ' ' + (stats.matchSuccesses === 1 ? 'time' : 'times') + '!'
      : rung.filled
        ? "Take away the lines that don't belong to match the clock!"
        : 'Tap segments to match the clock!';
    const body = createIntroBody(intro);
    // How far up the ladder she is, in words: the only place it is ever
    // spelled out. She just meets a board that behaves differently.
    appendBodyNote(body, rung.note);
    appendScoreSection(board, { icon: '🧩', title: 'Match', body: body });
  }

  // Each mode's rung, in words, is the only place it is ever spelled out.
  if (stats.usedQuiz) {
    const intro = stats.quizCorrect === 0 && stats.quizWrong === 0
      ? 'You opened Quiz - listen and pick the time next time!'
      : 'Quiz: ' + stats.quizCorrect + ' correct' + (stats.quizWrong ? ', ' + stats.quizWrong + ' ' + (stats.quizWrong === 1 ? 'oops tap' : 'oops taps') : '') + '.';
    const label = stats.quizCorrect > 0 ? 'These took an extra try (you got them!):' : 'These were tricky:';
    appendScoreSection(board, {
      icon: '❓',
      title: 'Quiz',
      body: buildModeBody(intro, stats.quizStruggled, label, quizRung(quizLadder.getRung()).note)
    });
  }

  if (stats.usedNext) {
    const intro = stats.nextCorrect === 0 && stats.nextWrong === 0
      ? 'You opened Next - pick the time that comes next!'
      : 'Next: ' + stats.nextCorrect + ' correct' + (stats.nextWrong ? ', ' + stats.nextWrong + ' ' + (stats.nextWrong === 1 ? 'oops tap' : 'oops taps') : '') + '.';
    appendScoreSection(board, {
      icon: '⏭️',
      title: 'Next',
      body: buildModeBody(intro, stats.nextStruggled, 'These needed another look:',
        nextRung(nextLadder.getRung()).note)
    });
  }

  const modes = [];
  if (stats.usedWatch) modes.push('Watch');
  if (stats.usedMatch) modes.push('Match');
  if (stats.usedQuiz) modes.push('Quiz');
  if (stats.usedNext) modes.push('Next');
  if (modes.length > 0) {
    appendScoreSection(board, {
      icon: '🎯',
      title: 'Modes tried',
      body: 'You explored: ' + modes.join(', ') + '.'
    });
  }

  cancelSpeech();
}

function stopClockGame() {
  cancelSpeech();
  stopTickLoop();
  if (activeMode && activeMode.teardown) {
    activeMode.teardown();
    activeMode = null;
  }
  thumbsDown.hide();
  hint.stop();
  wrongPause.stop();
}

const session = createTimedSession({
  sessionKey: CLOCK_SESSION_KEY,
  statsKey: 'ariaClockStats',
  defaultStats: createClockStats,
  normalizeStats: normalizeClockStats,
  stopGame: stopClockGame,
  renderSummary
});

// The hint nudge for Quiz and Next: after two wrong picks or a long pause, the
// right clock glows. Next used to go without, because it was a wait for the
// real minute to turn; now every round is answered on the spot, so it gets
// the same help Quiz does.
let roundHinted = false;
// Quiz and Next rest their three clocks after a wrong pick, for as long as the X
// is up (createWrongPause in shared/feedback.js), so tapping all three in a row
// isn't the quickest way through.
const wrongPause = createWrongPause();
const hint = createHintNudge({
  onFlash: function() {
    roundHinted = true;
    flashHintEl(appMain.querySelector('.clock-option[data-correct="1"]'));
  },
  isActive: function() {
    return (currentMode === 'quiz' || currentMode === 'next') && !session.isSessionEnded();
  }
});

function setMode(name) {
  if (session.isSessionEnded()) return;
  if (CLOCK_MODES.indexOf(name) === -1) name = 'watch';
  if (currentMode === name && activeMode != null) return;
  currentMode = name;
  rememberSessionMode(CLOCK_SESSION_KEY, currentMode);
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === name);
  });

  if (activeMode && activeMode.teardown) activeMode.teardown();
  stopTickLoop();
  appMain.innerHTML = '';
  cancelSpeech();
  thumbsDown.hide();
  hint.stop();
  wrongPause.stop();

  if (session.shouldTrackStats()) {
    session.mutateStats(function(stats) {
      if (name === 'watch') stats.usedWatch = true;
      else if (name === 'match') stats.usedMatch = true;
      else if (name === 'quiz') stats.usedQuiz = true;
      else if (name === 'next') stats.usedNext = true;
    });
  }

  if (name === 'watch') activeMode = enterWatch();
  else if (name === 'match') activeMode = enterMatch();
  else if (name === 'quiz') activeMode = enterQuiz();
  else if (name === 'next') activeMode = enterNext();
}

// `getTime` names the time to say, for a clock that isn't showing the real
// one; without it the face says what time it is now.
function enableSpeakOnTap(face, getTime) {
  face.classList.add('clock-face--speakable');
  face.setAttribute('role', 'button');
  face.setAttribute('tabindex', '0');
  face.setAttribute('aria-label', 'Tap to hear the time');

  function speakNow() {
    if (session.isSessionEnded()) return;
    let t = getTime ? getTime() : null;
    if (!t) {
      const now = new Date();
      t = { h: get12Hour(now), m: now.getMinutes() };
    }
    speakText(timeToWords(t.h, t.m), { rate: 0.88 });
    face.classList.remove('is-speaking');
    void face.offsetWidth;
    face.classList.add('is-speaking');
  }

  face.addEventListener('click', function() {
    speakNow();
    // A tap can leave Safari's focus ring stuck around this custom button.
    // Keyboard activation uses the key handler below and keeps its focus.
    face.blur();
  });
  face.addEventListener('keydown', function(ev) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      speakNow();
    }
  });
  face.addEventListener('animationend', function(ev) {
    if (ev.animationName === 'clock-speak-pulse') face.classList.remove('is-speaking');
  });
}

function enterWatch() {
  const wrap = document.createElement('div');
  wrap.className = 'watch-wrap';
  const face = buildClockFace({ showSeconds: true, sizeClass: 'clock-face--real clock-face--big' });
  enableSpeakOnTap(face);
  wrap.appendChild(face);
  appMain.appendChild(wrap);

  startTickLoop(function(now) {
    renderClockTime(face, get12Hour(now), now.getMinutes(), now.getSeconds(), realClockOpts(now));
  });

  return {
    teardown: function() { stopTickLoop(); cancelSpeech(); }
  };
}

// What Match asks of her, on screen and out loud. She was treating the board
// as a game of its own (clear the lines) without ever looking at the clock
// above, so a new board now starts by pointing at it.
const MATCH_PROMPT = 'Make your clock look like this one!';

function enterMatch() {
  const wrap = document.createElement('div');
  wrap.className = 'match-wrap';

  const prompt = document.createElement('p');
  prompt.className = 'clock-prompt';
  prompt.textContent = MATCH_PROMPT;
  wrap.appendChild(prompt);

  const realFace = buildClockFace({ showSeconds: true, sizeClass: 'clock-face--real clock-face--big' });
  const manualFace = buildClockFace({ showSeconds: true, sizeClass: 'clock-face--manual clock-face--big' });
  enableSpeakOnTap(realFace);

  // Stack both clocks left-aligned so HH lines up under HH and MM under MM.
  // (Centering each face independently would offset the narrower manual clock.)
  const stack = document.createElement('div');
  stack.className = 'match-stack';
  stack.appendChild(realFace);
  stack.appendChild(manualFace);
  wrap.appendChild(stack);
  appMain.appendChild(wrap);

  const manualState = { h1: new Set(), h2: new Set(), m1: new Set(), m2: new Set() };
  let isMatching = false;
  // Taps that went the wrong way on the board she's on now, and whether that
  // board has been solved yet — together they decide whether the next one
  // still comes filled in.
  let boardMistakes = 0;
  let boardDone = false;
  let boardDoneAt = 0;
  let refillPending = false;
  let lastMinute = null;
  let rung = matchRung(matchLadder.getRung());
  // Whether the marks have flashed at all on this board. A board she only
  // finished once the red started flashing is not evidence she can do without
  // it, so it counts as neither a clean board nor a missed one.
  let boardNudged = false;
  let nudgeShowing = false;
  let nudgeHideTimer = null;
  let endTimer = null;
  // Digits that have had their star on this board. Once each: otherwise
  // breaking a finished digit and mending it would earn the star again, and
  // that becomes a game of its own.
  const starredDigits = new Set();

  // On the nudging rungs the marks stay hidden until this fires, then swell up
  // and fade back out. paintSegments does the actual class work on its next
  // pass, so a line that turns wrong mid-flash joins in rather than waiting.
  const marksNudge = createHintNudge({
    missThreshold: 2,
    idleMs: MATCH_NUDGE_IDLE_MS,
    flashEveryMs: MATCH_NUDGE_EVERY_MS,
    isActive: function() { return rung.marks === 'nudge' && !session.isSessionEnded(); },
    onFlash: function() {
      boardNudged = true;
      nudgeShowing = true;
      clearTimeout(nudgeHideTimer);
      nudgeHideTimer = window.setTimeout(function() { nudgeShowing = false; }, MATCH_NUDGE_HOLD_MS);
    }
  });

  // Start her on a fresh board at whatever rung she's on: filled in with every
  // line the face can show while she's still learning the digits, dark once
  // she's ready to draw them. A new board is the only place the ladder is
  // allowed to move, so nothing ever changes under her mid-puzzle — the next
  // board simply arrives different.
  function seedBoard() {
    boardTime = nowTime();
    rung = matchRung(matchLadder.getRung());
    const board = startingBoardSegments(rung.filled);
    CLOCK_SLOTS.forEach(function(pos) {
      manualState[pos] = new Set(board[pos]);
      setDigitState(manualFace._slots[pos], manualState[pos]);
    });
    manualFace.classList.toggle('marks-steady', rung.marks === 'steady');
    manualFace.classList.toggle('marks-nudge', rung.marks === 'nudge');
    boardMistakes = 0;
    boardDone = false;
    boardDoneAt = 0;
    refillPending = false;
    isMatching = false;
    boardNudged = false;
    nudgeShowing = false;
    clearTimeout(nudgeHideTimer);
    nudgeHideTimer = null;
    starredDigits.clear();
    manualFace.classList.remove('matching');
    marksNudge.reset();
  }

  function nowTime() {
    const now = new Date();
    return { h: get12Hour(now), m: now.getMinutes() };
  }

  function currentTargetsAt(t) {
    const segs = targetSegmentsForTime(t.h, t.m);
    return {
      h1: new Set(segs.h1),
      h2: new Set(segs.h2),
      m1: new Set(segs.m1),
      m2: new Set(segs.m2)
    };
  }

  // The time the board in front of her was dealt for.
  let boardTime = nowTime();

  function currentTargets() {
    const now = new Date();
    const segs = targetSegmentsForTime(get12Hour(now), now.getMinutes());
    return {
      h1: new Set(segs.h1),
      h2: new Set(segs.h2),
      m1: new Set(segs.m1),
      m2: new Set(segs.m2)
    };
  }

  // Grade every lit segment against the clock above, one line at a time: on a
  // board whose marks are on, a line that belongs goes blue so she can see
  // each stroke land instead of waiting for the whole digit to be right. A line
  // that doesn't belong turns pulsing red — it has to shout as loudly as the
  // correct ones do, or a stray stroke leaves the clock looking right while
  // the chime never comes and she can't tell why.
  //
  // Dark segments are normally left alone, because on a board she built from a
  // dark face colouring them in would just trace the answer. On a board that
  // started filled in there's nothing left to trace — she was shown every line
  // to begin with — and a dark segment means she took one away, so a needed one
  // she's cleared by mistake comes back as a breathing yellow outline: put me
  // back. Without it the board looks entirely right, with no red anywhere, and
  // still never chimes.
  function paintSegments(targets) {
    CLOCK_SLOTS.forEach(function(pos) {
      const target = targets[pos];
      const segs = manualFace._slots[pos].querySelectorAll('.seg');
      for (let i = 0; i < segs.length; i++) {
        const name = segs[i].getAttribute('data-seg');
        const lit = manualState[pos].has(name);
        const wrong = lit && !target.has(name);
        const missing = rung.filled && !lit && target.has(name);
        // A CSS animation starts counting when it's applied, so segments
        // marked at different moments would each pulse or breathe to their own
        // beat — several bits of the clock moving out of step, which is tiring
        // to look at. Starting each one part-way into the cycle, by exactly how
        // far the shared beat already is, lines them all up.
        if ((wrong && !segs[i].classList.contains('seg-wrong')) ||
            (missing && !segs[i].classList.contains('seg-missing'))) {
          segs[i].style.animationDelay = markBeatOffset();
        }
        segs[i].classList.toggle('seg-right', lit && target.has(name));
        segs[i].classList.toggle('seg-missing', missing);
        // Whether either mark actually shows is the CSS's business (see the
        // marks-* classes); this only says the nudge is mid-flash.
        segs[i].classList.toggle('seg-nudging', nudgeShowing && (wrong || missing));
        segs[i].classList.toggle('seg-wrong', wrong);
      }
      // A digit with every line right glows a little brighter than a lone
      // blue line, so a finished digit is something worth keeping. Only the
      // CSS for a board whose marks are on lets it show.
      manualFace._slots[pos].classList.toggle('digit-done', setsEqual(manualState[pos], target));
    });
  }

  // `byTap` says her tap is what completed the board, rather than the clock
  // ticking round to a time her board already happened to show.
  function evaluateMatch(byTap) {
    const targets = currentTargets();
    paintSegments(targets);
    const matches =
      setsEqual(manualState.h1, targets.h1) &&
      setsEqual(manualState.h2, targets.h2) &&
      setsEqual(manualState.m1, targets.m1) &&
      setsEqual(manualState.m2, targets.m2);

    if (matches && !isMatching) {
      isMatching = true;
      manualFace.classList.add('matching');
      session.mutateStats(function(stats) { stats.matchSuccesses++; });
      audio.playMatchTone();
      if (!boardDone) {
        boardDone = true;
        boardDoneAt = Date.now();
        marksNudge.stop();
        // The same celebration the other modes give a right answer. It's also
        // what tells a board that only looks finished from one that is: a face
        // she has cleared too far can make a tidy shape, but it never brings
        // the confetti. Only for a board her tap finished — confetti for the
        // minute turning would be celebrating something she didn't do.
        if (byTap) {
          spawnConfetti({
            colors: CONFETTI_HEX,
            count: 48,
            originTop: '45vh',
            minDistance: 35,
            distanceJitter: 50,
            minDuration: 0.9,
            durationJitter: 0.7
          });
          showCelebrationEmojis();
          CLOCK_SLOTS.filter(function(pos) { return targets[pos].size; }).forEach(starDigit);
          endTimer = window.setTimeout(session.endsHere, MATCH_CHEER_MS);
        }
        // A board solved without a single tap going the wrong way, and without
        // the marks ever having to flash, is the evidence she's ready for one
        // rung less. A board she wrestled with drops her back. A board she
        // finished only once the red started flashing proves neither, so it
        // passes through. Fires once per board: putting a board right again
        // after it broke shouldn't be scored a second time.
        matchLadder.recordRound(
          boardMistakes > 0 ? 'missed' : boardNudged ? 'assisted' : 'clean');
      }
    } else if (!matches && isMatching) {
      isMatching = false;
      manualFace.classList.remove('matching');
    }
  }

  function restartAnimation(el, className) {
    el.classList.remove(className);
    void el.getBoundingClientRect();
    el.classList.add(className);
  }

  function shakeDigit(svg) {
    restartAnimation(svg, 'digit-shake');
  }

  // A gentle nod of a digit on the clock above, when the minute turns on a
  // board she'd finished (carryBoard), to show which digit moved. It used to
  // flash on every tap as well, brightening the digit above with a light behind
  // it; in the clock's yellow it came out as a sharp flash on every right tap,
  // which read to her (and to a grown-up) as "you did something wrong".
  function echoDigitAbove(pos) {
    restartAnimation(realFace._slots[pos], 'digit-echo');
  }

  // A digit her tap has just made right: a star over it and the chime, so a
  // finished digit is a prize in its own right and not just one step towards
  // the board. On every rung: it used to be only where the marks are on, so as
  // she climbed the prize that kept her going quietly went away. It only ever
  // says "this one's right", never which line is wrong, so it takes nothing
  // away from what the higher rungs are for.
  function celebrateDigit(pos) {
    if (starredDigits.has(pos)) return;
    starredDigits.add(pos);
    audio.playChime();
    starDigit(pos);
  }

  function starDigit(pos) {
    const box = manualFace._slots[pos].getBoundingClientRect();
    const star = document.createElement('div');
    star.className = 'digit-star';
    star.textContent = '⭐';
    star.setAttribute('aria-hidden', 'true');
    star.style.left = (box.left + box.width / 2) + 'px';
    star.style.top = box.top + 'px';
    wrap.appendChild(star);
    window.setTimeout(function() { star.remove(); }, DIGIT_STAR_MS);
  }

  function toggleSeg(pos, segName) {
    if (session.isSessionEnded()) return;
    const set = manualState[pos];
    const wasLit = set.has(segName);
    const target = currentTargets()[pos];
    const mistaken = isMistakenTap(wasLit, target.has(segName));
    const digitWasRight = setsEqual(set, target);
    if (mistaken && rung.marks === 'steady') {
      // On a board whose marks are on, a tap that goes the wrong way — most
      // often taking away a blue line along with the red ones — gets a small
      // shake of that digit and the soft "uh-oh", the way a wrong letter does
      // in Spell It. It's a step she's still working on, not an answer, so no
      // big X. Only where the marks are on: anywhere else the sound would hand
      // her the marks the rung has taken away.
      audio.playSoftTone();
      shakeDigit(manualFace._slots[pos]);
    }
    if (!boardDone && mistaken) {
      boardMistakes++;
      marksNudge.registerMiss();
    } else {
      // Working away at it is not being stuck, so put the countdown back.
      marksNudge.poke();
    }
    if (wasLit) set.delete(segName);
    else set.add(segName);
    setDigitState(manualFace._slots[pos], set);
    evaluateMatch(true);
    // A tap that finishes the whole board gets the confetti instead.
    if (!isMatching && !digitWasRight && setsEqual(set, target)) {
      celebrateDigit(pos);
    }
    // A line she's just put in the right place pops as it goes blue. Only
    // the CSS for a board whose marks are on lets it show. The delay that kept
    // its yellow breathing on the shared beat has to go first, or the pop would
    // start already over.
    const seg = manualFace._slots[pos].querySelector('.seg[data-seg="' + segName + '"]');
    if (seg && !wasLit && seg.classList.contains('seg-right')) {
      seg.style.animationDelay = '';
      seg.classList.remove('seg-placed');
      void seg.getBoundingClientRect();
      seg.classList.add('seg-placed');
    }
  }

  // When the minute turns on a board she's finished, the board is kept: it
  // already shows the last minute, so she only has to change the digit that
  // moved (the 2 into a 3), not build or clear the whole clock again. It used
  // to fill back in, which on a filled rung meant a face full of red to clear
  // away for the sake of one digit, and threw away work she had got right.
  //
  // It counts as a new board all the same — scored on its own, so the ladder
  // can move here, and the marks follow whatever rung that leaves her on. Only
  // the starting board is the old one's. The digits that changed pulse on the
  // clock above, to show her where to look.
  function carryBoard() {
    const was = currentTargetsAt(boardTime);
    rung = matchRung(matchLadder.getRung());
    manualFace.classList.toggle('marks-steady', rung.marks === 'steady');
    manualFace.classList.toggle('marks-nudge', rung.marks === 'nudge');
    boardMistakes = 0;
    boardDone = false;
    boardDoneAt = 0;
    refillPending = false;
    boardNudged = false;
    nudgeShowing = false;
    clearTimeout(nudgeHideTimer);
    nudgeHideTimer = null;
    starredDigits.clear();
    marksNudge.reset();
    boardTime = nowTime();
    const now = currentTargets();
    CLOCK_SLOTS.forEach(function(pos) {
      if (!setsEqual(was[pos], now[pos])) echoDigitAbove(pos);
    });
  }

  // Opening Match points at the clock to copy: it swells twice while the
  // prompt is said, since she was treating the board as a game of its own.
  // After that the board carries from minute to minute (carryBoard), and only
  // the digits that changed pulse.
  function introduceBoard() {
    if (session.isSessionEnded()) return;
    restartAnimation(realFace, 'look-here');
    speakText(MATCH_PROMPT, { rate: 0.88 });
  }

  realFace.addEventListener('animationend', function(ev) {
    if (ev.animationName === 'clock-look-here') realFace.classList.remove('look-here');
  });

  CLOCK_SLOTS.forEach(function(pos) {
    const svg = manualFace._slots[pos];
    // Only the segments this digit was actually built with are tappable — the
    // leading hour has just the two on the right.
    segmentsForSlot(pos).forEach(function(segName) {
      const hit = document.createElementNS(SVG_NS, 'polygon');
      hit.setAttribute('points', SEGMENT_HIT_POLYGONS[segName]);
      hit.setAttribute('class', 'seg-hit');
      hit.setAttribute('data-seg', segName);
      hit.setAttribute('role', 'button');
      hit.setAttribute('tabindex', '0');
      hit.setAttribute('aria-label', POSITION_LABELS[pos] + ', ' + SEG_LABELS[segName]);
      hit.addEventListener('click', function() { toggleSeg(pos, segName); });
      hit.addEventListener('keydown', function(ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          toggleSeg(pos, segName);
        }
      });
      svg.appendChild(hit);
    });
  });

  // Take the pop and the shake off once they've played, or the pop would play
  // again the next time that segment turned blue without being tapped — a
  // fresh board filling in.
  manualFace.addEventListener('animationend', function(ev) {
    if (ev.animationName === 'seg-placed-pop') ev.target.classList.remove('seg-placed');
    if (ev.animationName === 'digit-shake') ev.target.classList.remove('digit-shake');
  });

  seedBoard();
  introduceBoard();

  startTickLoop(function(now) {
    renderClockTime(realFace, get12Hour(now), now.getMinutes(), now.getSeconds(), realClockOpts(now));
    // Hand the manual face the live hue so its correct segments stay in step
    // with the real clock's color as it drifts, and the same colon beat so the
    // copy blinks along with the clock it's copying instead of sitting still.
    const msFraction = now.getMilliseconds() / 1000;
    manualFace.style.setProperty('--led-hue', String(
      ledHueFor(get12Hour(now), now.getMinutes(), now.getSeconds(), msFraction)
    ));
    const colonOpacity = String(colonOpacityFor(now.getSeconds(), msFraction));
    manualFace._colons.forEach(function(c) {
      c.style.setProperty('--colon-opacity', colonOpacity);
    });
    const ss = formatTwo(now.getSeconds());
    renderDigit(manualFace._slots.s1, Number(ss[0]));
    renderDigit(manualFace._slots.s2, Number(ss[1]));

    // A solved board becomes the next minute's board when the minute turns,
    // kept as it is (see carryBoard). A board she's still working on is left
    // alone too — the clock moving on under her is part of the game, and
    // wiping her half-built face would be a punishment for taking her time.
    const minute = now.getMinutes();
    if (lastMinute != null && minute !== lastMinute && boardDone) refillPending = true;
    lastMinute = minute;
    if (refillPending && now.getTime() - boardDoneAt >= MATCH_REFILL_DELAY_MS && !session.endsHere()) carryBoard();

    evaluateMatch();
  });

  return {
    teardown: function() {
      stopTickLoop();
      cancelSpeech();
      marksNudge.stop();
      clearTimeout(endTimer);
      clearTimeout(nudgeHideTimer);
      nudgeHideTimer = null;
    }
  };
}

// The buttons Quiz and Next both deal: one clock per choice, marked so the
// hint nudge can find the right one.
function renderClockOptions(optRow, opts, onTap) {
  optRow.innerHTML = '';
  opts.forEach(function(opt) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'clock-option';
    btn.setAttribute('aria-label', timeToWords(opt.h, opt.m));
    btn.dataset.correct = opt.correct ? '1' : '0';
    const face = buildClockFace({ showSeconds: false, sizeClass: 'clock-face--option' });
    renderClockTime(face, opt.h, opt.m, null, {});
    btn.appendChild(face);
    btn.addEventListener('click', function() { onTap(btn, opt); });
    optRow.appendChild(btn);
  });
}

function isSavedClockTime(t) {
  return !!t && typeof t.h === 'number' && typeof t.m === 'number';
}

function isSavedOptionList(opts) {
  return Array.isArray(opts) && opts.length === 3 && opts.every(isSavedClockTime) &&
    opts.filter(function(o) { return o.correct; }).length === 1;
}

function celebrateRightClock(btn) {
  // A right pick straight after a wrong one mustn't celebrate under the X.
  thumbsDown.hide();
  btn.classList.remove('pop');
  void btn.offsetWidth;
  btn.classList.add('pop');
  spawnConfetti({
    colors: CONFETTI_HEX,
    count: 48,
    originTop: '45vh',
    minDistance: 35,
    distanceJitter: 50,
    minDuration: 0.9,
    durationJitter: 0.7
  });
  showCelebrationEmojis();
  audio.playChime();
}

// How a solved round counts on its ladder: a wrong tap sets her back, a round
// she only got once the hint flashed proves nothing either way, and anything
// else is a clean one (see shared/progression.js).
function roundOutcome(missed) {
  return missed ? 'missed' : roundHinted ? 'assisted' : 'clean';
}

function enterQuiz() {
  const wrap = document.createElement('div');
  wrap.className = 'quiz-wrap';

  const prompt = document.createElement('p');
  prompt.className = 'clock-prompt';
  wrap.appendChild(prompt);

  // On the bottom rung the time she's listening for is drawn here as well.
  const shownSlot = document.createElement('div');
  shownSlot.className = 'quiz-shown';
  wrap.appendChild(shownSlot);

  const optRow = document.createElement('div');
  optRow.className = 'option-row';
  wrap.appendChild(optRow);

  const replay = document.createElement('button');
  replay.type = 'button';
  replay.className = 'clock-replay-btn';
  replay.setAttribute('aria-label', 'Replay the time');
  replay.textContent = '🔊';
  wrap.appendChild(replay);

  appMain.appendChild(wrap);

  const QUIZ_STATE_KEY = CLOCK_SESSION_KEY + ':quiz';

  let round = null;
  let roundLocked = false;
  let roundMissed = false;
  let delayedNextTimer = null;
  let respeakTimer = null;

  function speakRound() {
    if (session.isSessionEnded() || !round) return;
    speakText(timeToWords(round.target.h, round.target.m), { rate: 0.88 });
  }

  function renderRound() {
    prompt.textContent = round.show ? 'Find this time!' : 'Which time did you hear?';
    shownSlot.innerHTML = '';
    if (round.show) {
      // Drawn the way the choices are, colour and all, so the one to find is
      // the same picture rather than merely the same time.
      const face = buildClockFace({ showSeconds: false, sizeClass: 'clock-face--off' });
      renderClockTime(face, round.target.h, round.target.m, null, {});
      enableSpeakOnTap(face, function() { return round.target; });
      shownSlot.appendChild(face);
    }
    renderClockOptions(optRow, round.opts, onOptionTap);
  }

  // The rung is read here and only here, so a round never changes under her.
  function newRound() {
    clearTimeout(delayedNextTimer);
    delayedNextTimer = null;
    clearTimeout(respeakTimer);
    wrongPause.stop();
    roundLocked = false;
    roundMissed = false;
    roundHinted = false;
    thumbsDown.hide();

    const saved = loadRoundState(QUIZ_STATE_KEY);
    if (saved && isSavedClockTime(saved.target) && isSavedOptionList(saved.opts)) {
      round = { target: saved.target, show: saved.show === true, opts: saved.opts };
    } else {
      const prev = round;
      do {
        round = quizRound(quizLadder.getRung(), Math.random, BLUE_FIFTEEN.on ? 15 : undefined);
      } while (prev && sameClockTime(prev.target, round.target));
      saveRoundState(QUIZ_STATE_KEY, round);
    }
    renderRound();
    cancelSpeech();
    window.setTimeout(speakRound, 280);
    hint.reset();
  }

  function onOptionTap(btn, opt) {
    if (session.isSessionEnded() || roundLocked || wrongPause.isResting()) return;
    if (opt.correct) {
      roundLocked = true;
      hint.stop();
      clearTimeout(respeakTimer);
      saveRoundState(QUIZ_STATE_KEY, null);
      session.mutateStats(function(stats) { stats.quizCorrect++; });
      quizLadder.recordRound(roundOutcome(roundMissed));
      cancelSpeech();
      celebrateRightClock(btn);
      delayedNextTimer = window.setTimeout(function() {
        delayedNextTimer = null;
        if (!session.endsHere()) newRound();
      }, 1900);
      return;
    }

    roundMissed = true;
    session.mutateStats(function(stats) {
      stats.quizWrong++;
      pushUniqueStruggle(stats.quizStruggled, keyForTime(round.target.h, round.target.m));
    });
    thumbsDown.show();
    audio.playBuzzer();
    hint.registerMiss();
    // Say it again once the clocks come back: a wrong pick most often means
    // she didn't catch the time, and tapping 🔊 isn't something she'll think of.
    clearTimeout(respeakTimer);
    wrongPause.start(optRow, speakRound);
  }

  replay.addEventListener('click', function() {
    speakRound();
    replay.blur();
  });

  newRound();

  return {
    teardown: function() {
      cancelSpeech();
      clearTimeout(delayedNextTimer);
      clearTimeout(respeakTimer);
      delayedNextTimer = null;
    }
  };
}

// Next: a clock and three choices for the minute after it. Every tap is
// answered on the spot, and the right one makes the clock tick over to it.
function enterNext() {
  const wrap = document.createElement('div');
  wrap.className = 'next-wrap';

  const prompt = document.createElement('p');
  prompt.className = 'clock-prompt';
  prompt.textContent = 'What time comes next?';
  wrap.appendChild(prompt);

  const shownFace = buildClockFace({ showSeconds: false, sizeClass: 'clock-face--real clock-face--big' });
  enableSpeakOnTap(shownFace, function() { return round && round.shown; });
  wrap.appendChild(shownFace);

  const optRow = document.createElement('div');
  optRow.className = 'option-row';
  wrap.appendChild(optRow);

  appMain.appendChild(wrap);

  const NEXT_STATE_KEY = CLOCK_SESSION_KEY + ':next';

  let round = null;
  let roundLocked = false;
  let roundMissed = false;
  let delayedNextTimer = null;

  function showTime(t) {
    renderClockTime(shownFace, t.h, t.m, 0, { colorCycling: true });
  }

  function speakRound() {
    if (session.isSessionEnded() || !round) return;
    speakText(timeToWords(round.shown.h, round.shown.m) + '. What comes next?', { rate: 0.88 });
  }

  // The rung is read here and only here, so a round never changes under her.
  function newRound() {
    clearTimeout(delayedNextTimer);
    delayedNextTimer = null;
    wrongPause.stop();
    roundLocked = false;
    roundMissed = false;
    roundHinted = false;
    thumbsDown.hide();
    shownFace.classList.remove('tick-over');

    const saved = loadRoundState(NEXT_STATE_KEY);
    if (saved && isSavedClockTime(saved.shown) && isSavedOptionList(saved.opts)) {
      round = { shown: saved.shown, opts: saved.opts };
    } else {
      const prev = round;
      do {
        round = nextRound(nextLadder.getRung(), Math.random, BLUE_FIFTEEN.on ? 15 : undefined);
      } while (prev && sameClockTime(prev.shown, round.shown));
      saveRoundState(NEXT_STATE_KEY, round);
    }
    showTime(round.shown);
    renderClockOptions(optRow, round.opts, onOptionTap);
    cancelSpeech();
    window.setTimeout(speakRound, 280);
    hint.reset();
  }

  function onOptionTap(btn, opt) {
    if (session.isSessionEnded() || roundLocked || wrongPause.isResting()) return;
    if (opt.correct) {
      roundLocked = true;
      hint.stop();
      saveRoundState(NEXT_STATE_KEY, null);
      session.mutateStats(function(stats) { stats.nextCorrect++; });
      nextLadder.recordRound(roundOutcome(roundMissed));
      cancelSpeech();
      // The clock moves on to the time she picked: the minute she predicted,
      // arriving because she got it.
      showTime(opt);
      shownFace.classList.remove('tick-over');
      void shownFace.offsetWidth;
      shownFace.classList.add('tick-over');
      celebrateRightClock(btn);
      delayedNextTimer = window.setTimeout(function() {
        delayedNextTimer = null;
        if (!session.endsHere()) newRound();
      }, 2200);
      return;
    }

    roundMissed = true;
    session.mutateStats(function(stats) {
      stats.nextWrong++;
      pushUniqueStruggle(stats.nextStruggled, keyForTime(round.shown.h, round.shown.m));
    });
    thumbsDown.show();
    audio.playBuzzer();
    hint.registerMiss();
    wrongPause.start(optRow);
  }

  newRound();

  return {
    teardown: function() {
      cancelSpeech();
      clearTimeout(delayedNextTimer);
      delayedNextTimer = null;
    }
  };
}

document.querySelectorAll('.mode-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    setMode(btn.dataset.mode);
    btn.blur();
  });
});

initGamePage({
  session: session,
  stop: stopClockGame,
  start: function() { setMode(readSessionMode(CLOCK_SESSION_KEY, 'quiz')); },
  onResume: function() {
    stopClockGame();
    setMode(currentMode || 'watch');
  }
});
