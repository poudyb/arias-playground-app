// Calculator — two modes, both on the same pretend calculator:
//   Free Play — a calculator that only does what she means: a number, plus or
//               minus, a number, equals, and after the answer plus or minus
//               carries on from it. At each step only that step's keys are
//               lit; everything else (a second number in a row, a minus first,
//               a minus that goes below zero, an answer past 100, a
//               second operator, equals again) is greyed out and does
//               nothing. See shared/calc-logic.js. There is no 0 key.
//   Quiz      — a number to make ("Make 7!") and the calculator to make it
//               with. An answer short of it is a step on the way: she carries
//               on from it. Climbs a ladder (MAKE_RUNGS).
//
// Beside the calculator, every number she types is drawn as dots: orange for
// the first, blue for the second. When she presses = the blue dots slide over
// to join the orange ones (plus), or the ones being taken away float off
// (minus), and what is left is the answer. Tapping the dots counts them out
// loud.

const CALC_SESSION_KEY = 'ariaCalcSession';
const CALC_STATS_KEY = 'ariaCalcStats';
const CALC_MODES = ['freeplay', 'quiz'];
const MAKE_STATE_KEY = CALC_SESSION_KEY + ':quiz';
// How many different Free Play sums the parent summary keeps.
const PLAY_SEEN_CAP = 12;
const CONFETTI_HEX = ['#ff8f3a', '#3a8dff', '#ffd54f', '#66bb6a', '#ba68c8', '#4dd0e1'];

// The dots' timing. LEAVE_MS matches dot-leave in calculator.css; GATHER_MS is
// how long the dots take to slide into the answer.
const LEAVE_MS = 450;
const GATHER_MS = 520;
const GATHER_STAGGER_MS = 22;
const FRAME_GATHER_STAGGER_MS = 5;
const POP_STAGGER_MS = 70;
const FRAME_POP_STAGGER_MS = 15;
// How long Quiz waits without a key press before the hint lights a key.
const QUIZ_HINT_IDLE_MS = 12000;
// Free Play holds the keys after = until the answer has landed and been said,
// then a short rest before the next sum can start; never longer than the
// maximum, in case the speech doesn't report back.
const ANSWER_REST_MS = 350;
const ANSWER_HOLD_MAX_MS = 4500;

// Where Quiz sits on its ladder: three clean rounds climb a rung, two with
// a miss drop one, a round she only got after the hint passes through. Read
// only when a round starts, never shown to her.
const makeLadder = createLadderProgression({
  storageKey: 'ariaCalcMakeRung',
  rungs: MAKE_RUNGS.length,
  promoteAfter: 3,
  demoteAfter: 2
});

const appMain = document.getElementById('app-main');
const audio = createAudioFeedback();
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

let currentMode = null;
let activeMode = null;

// Laid out like the calculator she already has: 7-8-9 along the top, and down
// the right the keys she presses in order: minus, plus, equals. Every key is the
// same colour: whether it's lit or grey is the only thing colour says here. (A
// green = and a red C, on top of lit-or-grey, were too many meanings at once,
// and red read to her as "interesting", so C was the key she pressed most.)
// Once a sum is whole, = is the only key lit, so it is found by elimination
// rather than by knowing what it's for.
//
// Only the operators the game can use are drawn at all. A Quiz rung that's
// plus-only doesn't show a minus key sitting there grey for the whole round —
// that read as "minus is broken", not "not this time". Its one operator stands
// tall where the two would be.
//
// Free Play's C is a key the width of the keypad, across the top under the
// screen it wipes: lit only once the answer is up, when it's the one way on.
function keyLayout(ops, clear) {
  const both = ops.indexOf('+') !== -1 && ops.indexOf('-') !== -1;
  const tall = both ? '' : ' calc-key--tall';
  const opKeys = ['-', '+'].filter(function(op) { return ops.indexOf(op) !== -1; })
    .map(function(op) { return [op, opSign(op), 'calc-key--op' + tall]; });
  const layout = [['7'], ['8'], ['9'], opKeys[0], ['4'], ['5'], ['6']];
  if (both) layout.push(opKeys[1]);
  const keys = layout.concat([['1'], ['2'], ['3'], ['=', '=', 'calc-key--op']]);
  return clear ? [[CALC_CLEAR_KEY, 'C', 'calc-key--clear']].concat(keys) : keys;
}
const KEY_NAMES = { '+': 'plus', '-': 'minus', '=': 'equals', C: 'clear' };

function opSign(op) {
  return op === '-' ? '−' : '+';
}

function restartAnimation(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function toArray(list) {
  return Array.prototype.slice.call(list);
}

// Each key says itself as it's pressed, so the sum is heard as it's built. The
// first number of a sum replaces whatever was being said; the operator and the
// second number wait their turn behind it, so a quick "3 + 3" is heard whole
// ("three plus three") rather than as its last word, and the second "three"
// isn't dropped for being the same word as the first.
function speakKey(key, next) {
  // Equals is said with its answer, by the page.
  if (key === '=') return;
  const word = KEY_NAMES[key] || CALC_NUMBER_WORDS[Number(key)];
  const startsAfresh = next && (calcPhase(next) === 'first' || calcPhase(next) === 'start');
  if (word) speakText(word, { rate: 0.9, queue: !startsAfresh });
}

// Run `go` once `utterance` has finished being said (or at once if nothing was
// said). The caller keeps its own fallback timer.
function whenSpoken(utterance, go) {
  if (!utterance) { go(); return; }
  let done = false;
  function once() { if (!done) { done = true; go(); } }
  utterance.addEventListener('end', once);
  utterance.addEventListener('error', once);
}

// ---- The calculator --------------------------------------------------------

function buildCalculator(options) {
  const el = document.createElement('div');
  el.className = 'calc';

  // The screen shows the whole sum, not just the last number the way a real
  // one does: "3 + 4 = 7" stays up, so she can read back what she did.
  const screen = document.createElement('div');
  screen.className = 'calc-screen';
  screen.setAttribute('role', 'button');
  screen.setAttribute('tabindex', '0');
  screen.setAttribute('aria-label', 'Hear the sum');
  const cells = {};
  ['a', 'op', 'b', 'eq', 'r'].forEach(function(name) {
    const cell = document.createElement('span');
    cell.className = 'calc-cell calc-cell--' + name;
    screen.appendChild(cell);
    cells[name] = cell;
  });
  const cursor = document.createElement('span');
  cursor.className = 'calc-cursor';
  cursor.setAttribute('aria-hidden', 'true');
  screen.appendChild(cursor);
  el.appendChild(screen);

  const keysEl = document.createElement('div');
  keysEl.className = 'calc-keys';
  const keyEls = {};
  let drawnLayout = '';

  // (Re)draw the keypad for the operators the rules allow right now. Only
  // called between rounds, so the keys never change under her mid-sum.
  function drawKeys() {
    const rules = options.getRules();
    const ops = rules.ops || ['+', '-'];
    const layout = ops.join('') + (rules.clear ? 'C' : '');
    if (layout === drawnLayout) return;
    drawnLayout = layout;
    keysEl.innerHTML = '';
    keysEl.classList.toggle('has-clear', !!rules.clear);
    Object.keys(keyEls).forEach(function(k) { delete keyEls[k]; });
    keyLayout(ops, !!rules.clear).forEach(addKey);
  }

  function addKey(spec) {
    const key = spec[0];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'calc-key ' + (spec[2] || 'calc-key--digit');
    btn.textContent = spec[1] || key;
    btn.dataset.key = key;
    btn.setAttribute('aria-label', KEY_NAMES[key] || CALC_NUMBER_WORDS[Number(key)]);
    btn.addEventListener('click', function() {
      press(key);
      btn.blur();
    });
    // Take the one-shot glows off once played, or the hint's would sit on top
    // of the breathing "next" glow for good.
    btn.addEventListener('animationend', function(ev) {
      if (ev.animationName === 'calc-key-hint') btn.classList.remove('hint-flash');
    });
    btn.addEventListener('transitionend', function() { btn.classList.remove('is-pressed'); });
    keysEl.appendChild(btn);
    keyEls[key] = btn;
  }
  drawKeys();
  el.appendChild(keysEl);

  let state = emptyCalc();
  let locked = false;

  // A key that can't do anything right now is a real disabled button, drawn
  // flat and grey, so a tap on it is never a tap that silently does nothing.
  // The next step along the sum (the operators after a first number, equals
  // after a second, and after the answer whichever key the mode says is the way
  // on) breathes gently, to show the way through.
  function render() {
    const phase = calcPhase(state);
    cells.a.textContent = state.a == null ? '' : String(state.a);
    cells.op.textContent = state.op ? opSign(state.op) : '';
    cells.b.textContent = state.b == null ? '' : String(state.b);
    cells.eq.textContent = state.result == null ? '' : '=';
    cells.r.textContent = state.result == null ? '' : String(state.result);
    screen.dataset.phase = phase;
    const rules = options.getRules();
    const wayOn = phase === 'done' ? options.wayOnAfterAnswer(state) : null;
    CALC_KEYS.forEach(function(key) {
      const on = !locked && isKeyEnabled(state, key, rules);
      const btn = keyEls[key];
      if (!btn) return;
      btn.disabled = !on;
      btn.classList.toggle('is-next', on && (
        (phase === 'first' && (key === '+' || key === '-')) ||
        (phase === 'second' && key === '=') ||
        key === wayOn));
    });
  }

  function press(key) {
    if (locked || session.isSessionEnded()) return false;
    const prev = state;
    const next = calcPress(state, key, options.getRules());
    if (next === prev) return false;
    state = next;
    render();
    // The answer arrives with a little bounce.
    if (key === '=') restartAnimation(cells.r, 'is-new');
    options.onPress(key, prev, next);
    return true;
  }

  function speakScreen() {
    if (session.isSessionEnded()) return;
    const words = equationWords(state);
    if (!words) return;
    speakText(words, { rate: 0.9 });
    restartAnimation(screen, 'is-speaking');
  }

  screen.addEventListener('click', function() {
    speakScreen();
    screen.blur();
  });
  screen.addEventListener('keydown', function(ev) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      ev.stopPropagation();
      speakScreen();
    }
  });
  screen.addEventListener('animationend', function() { screen.classList.remove('is-speaking'); });

  render();

  return {
    el: el,
    keyEls: keyEls,
    press: press,
    getState: function() { return state; },
    isLocked: function() { return locked; },
    reset: function() { state = emptyCalc(); drawKeys(); render(); },
    setLocked: function(value) { locked = value; render(); },
    render: render
  };
}

// ---- The dots --------------------------------------------------------------
//
// Two trays side by side while she types (first number, sign, second number),
// and an answer tray they all gather into on =. In Quiz the answer tray is
// there from the start as a row of empty rings, one per dot the number needs,
// and the dots drop into them.

function buildDotsBoard(options) {
  const el = document.createElement('div');
  el.className = 'dots-board';
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', 'Count the dots');

  const work = document.createElement('div');
  work.className = 'dots-work';
  const trayA = document.createElement('div');
  trayA.className = 'tray tray--a';
  const sign = document.createElement('div');
  sign.className = 'dots-sign';
  const trayB = document.createElement('div');
  trayB.className = 'tray tray--b';
  work.appendChild(trayA);
  work.appendChild(sign);
  work.appendChild(trayB);

  const result = document.createElement('div');
  result.className = 'tray tray--result';

  el.appendChild(work);
  el.appendChild(result);

  const timers = [];
  // The "count for me" run in progress, if any (see countForMe).
  let autoRun = 0;

  // Count for me: under the board, not on it, so a touch on the dots is always
  // hers. The page puts it in place.
  const countBtn = document.createElement('button');
  countBtn.type = 'button';
  countBtn.className = 'count-btn';
  countBtn.setAttribute('aria-label', 'Count them for me');
  countBtn.innerHTML = '<span aria-hidden="true">\ud83d\udd0a</span> 1 2 3';
  let rings = 0;

  function later(fn, ms) {
    const id = window.setTimeout(function() {
      const i = timers.indexOf(id);
      if (i !== -1) timers.splice(i, 1);
      fn();
    }, ms);
    timers.push(id);
  }

  function cancel() {
    timers.forEach(function(id) { clearTimeout(id); });
    timers.length = 0;
    stopAuto();
  }

  function makeDot(kind, delayMs) {
    const dot = document.createElement('span');
    dot.className = 'dot dot--' + kind;
    // They pop in one after another, so a number arrives as a count.
    dot.style.animationDelay = delayMs + 'ms';
    return dot;
  }

  function fillTray(tray, n, kind) {
    tray.innerHTML = '';
    const framed = usesTenFrames(n);
    tray.classList.toggle('tray--frames', framed);
    if (framed) {
      frameSlots(tray, n).forEach(function(slot, i) { slot.appendChild(makeDot(kind, i * FRAME_POP_STAGGER_MS)); });
    } else {
      for (let i = 0; i < n; i++) tray.appendChild(makeDot(kind, i * POP_STAGGER_MS));
      setCols(tray, n);
    }
    tray.classList.add('is-set');
    if (tray === trayA) el.style.setProperty('--a-rows', String(framed ? 2 : Math.max(2, Math.ceil(n / 5))));
  }

  // Rows of five, like a ten-frame, but a plate no wider than it needs: three
  // dots sit on a plate for three.
  function setCols(tray, n) {
    tray.style.setProperty('--cols', String(Math.max(1, Math.min(5, n))));
  }

  function frameSlots(tray, n) {
    const columns = tenFrameColumns(n);
    tray.style.setProperty('--frame-cols', String(columns));
    tray.style.setProperty('--frame-rows', String(Math.ceil(tenFrameCount(n) / columns)));
    const slots = [];
    for (let f = 0; f < tenFrameCount(n); f++) {
      const frame = document.createElement('span');
      frame.className = 'frame';
      for (let i = 0; i < 10; i++) {
        const slot = document.createElement('span');
        slot.className = 'slot';
        frame.appendChild(slot);
        slots.push(slot);
      }
      tray.appendChild(frame);
    }
    slots.slice(n).forEach(function(slot) { slot.classList.add('slot--open'); });
    return slots.slice(0, n);
  }

  function buildSlots(n) {
    result.innerHTML = '';
    const framed = usesTenFrames(n);
    result.classList.toggle('tray--frames', framed);
    if (framed) return frameSlots(result, n);
    setCols(result, n);
    const slots = [];
    for (let i = 0; i < n; i++) {
      const slot = document.createElement('span');
      slot.className = 'slot' + (i < rings ? ' slot--ring' : '');
      result.appendChild(slot);
      slots.push(slot);
    }
    return slots;
  }

  function clear() {
    cancel();
    clearCounting();
    el.classList.remove('is-resolved');
    [trayA, trayB].forEach(function(tray) {
      tray.innerHTML = '';
      tray.classList.remove('is-set');
    });
    sign.textContent = '';
    el.style.removeProperty('--a-rows');
    result.classList.remove('is-full', 'is-short', 'is-over');
    buildSlots(rings);
    syncCountBtn();
  }

  function setRings(n) {
    rings = n;
    el.classList.toggle('has-rings', n > 0);
    clear();
  }

  // Follow the calculator one key at a time. Equals is left to resolve(), which
  // the page calls so it can act once the dots have landed.
  //
  // Each number she types is counted on its own (see countGroups), so what
  // she has counted stays through + or - and the second number: her green 1
  // to 5 are still there when the blue dots arrive, which count 1, 2, 3 for
  // themselves. Equals wipes them: the dots join up into one answer, and
  // that's counted from 1 to the total.
  function onPress(key, prev, next) {
    stopAuto();
    followKey(key, prev, next);
    syncCountBtn();
  }

  // Carrying on from an answer, its dots go back up as the first number.
  function followOperator(key, prev, next) {
    if (calcPhase(prev) === 'done') {
      clear();
      fillTray(trayA, next.a, 'a');
    }
    sign.textContent = opSign(key);
  }

  function followKey(key, prev, next) {
    if (key === '=') {
      clearCounting();
      return;
    }
    if (key === CALC_CLEAR_KEY) {
      clear();
      return;
    }
    if (key === '+' || key === '-') {
      followOperator(key, prev, next);
      return;
    }
    const before = calcPhase(prev);
    if (before !== 'op') {
      clear();
      fillTray(trayA, next.a, 'a');
      return;
    }
    if (next.op === '+') {
      fillTray(trayB, next.b, 'b');
      return;
    }
    // Minus: the last few of her dots get a blue ring, the colour of the
    // number taking them away. They're still there until she presses =, and
    // still hers to count: the green number is all of them.
    const dots = trayA.querySelectorAll('.dot');
    for (let i = next.a - next.b, k = 0; i < next.a; i++, k++) {
      dots[i].classList.add('dot--leaving');
      dots[i].style.animationDelay = (k * 70) + 'ms';
    }
  }

  // Slide the dots that stay into the answer tray. Measured before and after
  // the move, then each one is played back from where it was, so they glide
  // across rather than jump.
  function gatherStagger(count) {
    return usesTenFrames(count) ? FRAME_GATHER_STAGGER_MS : GATHER_STAGGER_MS;
  }

  function gather(dots) {
    const first = dots.map(function(d) { return d.getBoundingClientRect(); });
    const slots = buildSlots(Math.max(rings, dots.length));
    dots.forEach(function(d, i) {
      // A moved element restarts its CSS animation; the pop-in has been seen.
      d.classList.add('dot--settled');
      slots[i].appendChild(d);
    });
    sign.textContent = '';
    el.classList.add('is-resolved');
    syncCountBtn();
    if (reduceMotion || dots.length === 0 || typeof dots[0].animate !== 'function') return;
    dots.forEach(function(d, i) {
      const last = d.getBoundingClientRect();
      const dx = (first[i].left + first[i].width / 2) - (last.left + last.width / 2);
      const dy = (first[i].top + first[i].height / 2) - (last.top + last.height / 2);
      const scale = first[i].width / last.width;
      if (!dx && !dy && scale === 1) return;
      d.animate([
        { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + scale + ')' },
        { transform: 'translate(0, 0) scale(1)' }
      ], {
        duration: GATHER_MS,
        delay: i * gatherStagger(dots.length),
        easing: 'cubic-bezier(0.3, 0.8, 0.3, 1)',
        fill: 'backwards'
      });
    });
  }

  function resolve(done) {
    cancel();
    const leaving = toArray(trayA.querySelectorAll('.dot--leaving'));
    const staying = toArray(trayA.querySelectorAll('.dot:not(.dot--leaving)'))
      .concat(toArray(trayB.querySelectorAll('.dot')));
    leaving.forEach(function(d) {
      d.style.animationDelay = '';
      d.classList.add('dot--gone');
    });
    later(function() {
      leaving.forEach(function(d) { d.remove(); });
      gather(staying);
      const settle = reduceMotion ? 0 : GATHER_MS + staying.length * gatherStagger(staying.length);
      later(function() {
        if (rings > 0) {
          result.classList.toggle('is-full', staying.length === rings);
          result.classList.toggle('is-short', staying.length < rings);
          result.classList.toggle('is-over', staying.length > rings);
        }
        if (done) done(staying.length);
      }, settle);
    }, leaving.length && !reduceMotion ? LEAVE_MS : 0);
  }

  // What she can count, as groups each counted from 1 on its own. Once there's
  // an answer, that's the one group. Before it, each number she has typed is
  // its own: the green dots of the first, then the blue dots of a plus. For a
  // minus the green group is all of the first number, the ringed ones going
  // included: "six, and two of them go". With nothing typed, Quiz's rings, so
  // she can count how many she's making.
  function countGroups() {
    if (el.classList.contains('is-resolved')) return [toArray(result.querySelectorAll('.dot'))];
    const typed = [toArray(trayA.querySelectorAll('.dot')), toArray(trayB.querySelectorAll('.dot'))]
      .filter(function(g) { return g.length > 0; });
    if (typed.length > 0) return typed;
    const ringSlots = toArray(result.querySelectorAll('.slot--ring'));
    return ringSlots.length > 0 ? [ringSlots] : [];
  }

  function countable() {
    return [].concat.apply([], countGroups());
  }

  function groupOf(item) {
    return countGroups().filter(function(g) { return g.indexOf(item) !== -1; })[0] || [item];
  }

  function markCounted(item, n) {
    item.textContent = String(n);
    item.classList.add('is-counted');
    // A pop as the number appears, played once: its class comes off after, so
    // a later animation ending (the hop) or a move (into the answer) doesn't
    // play it again.
    item.classList.remove('is-popping');
    void item.offsetWidth;
    item.classList.add('is-popping');
  }

  function clearCounting() {
    toArray(el.querySelectorAll('.is-counted, .is-hop, .is-popping')).forEach(function(item) {
      item.classList.remove('is-counted', 'is-hop', 'is-popping');
      item.textContent = '';
    });
  }

  // ---- Counting with her finger ----
  //
  // She counts the way children do, touching each dot and saying its number,
  // so the board counts with her: the dot she touches gets the next number and
  // it's said aloud. (A tap used to count every dot by itself, so her "one"
  // touch set off "one, two, three..." and a second touch started it all over.)
  //
  // Each number counts on its own before =, and the answer from 1 after it
  // (see countGroups). It's forgiving. Any order is fine. A touch that misses, between dots or just
  // off one, counts the nearest dot not yet counted. Sliding a finger over the
  // dots counts each one it passes. Touching one she has already counted says
  // its number again and changes nothing, but only a touch squarely on it: one
  // near its edge that was meant for the uncounted dot beside it counts that
  // one. When the last one of a number is counted, that number's dots give a
  // little hop. Once everything's counted the count stays up: touching them
  // again just says their numbers, so a bounce of her finger or showing
  // someone her 16 never wipes it. A touch a moment later starts a fresh
  // count, for counting them again.

  function centreDistance(item, x, y) {
    const r = item.getBoundingClientRect();
    return Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
  }

  // The item the point is on: within `share` of its width from the centre (half
  // is anywhere on the circle).
  function itemOn(items, x, y, share) {
    let best = null;
    let bestD = Infinity;
    items.forEach(function(item) {
      const d = centreDistance(item, x, y);
      // Its laid-out size: a counted dot is drawn bigger (and bigger still as it
      // pops), and mustn't take touches meant for the one beside it.
      const reach = item.offsetWidth * share;
      if (d <= reach && d < bestD) { best = item; bestD = d; }
    });
    return best;
  }

  // The nearest item not yet counted, within a dot and a bit of the point.
  function nearestUncounted(items, x, y) {
    let best = null;
    let bestD = Infinity;
    items.forEach(function(item) {
      if (item.classList.contains('is-counted')) return;
      const d = centreDistance(item, x, y);
      const reach = item.offsetWidth * 1.2;
      if (d <= reach && d < bestD) { best = item; bestD = d; }
    });
    return best;
  }

  // When the last one was counted. For a moment after, touches only say the
  // numbers again (see touchAt).
  let finishedAt = 0;
  const FINISHED_HOLD_MS = 2500;

  function countedSoFar(items) {
    return items.filter(function(it) { return it.classList.contains('is-counted'); }).length;
  }

  function allCounted() {
    const items = countable();
    return items.length > 0 && countedSoFar(items) >= items.length;
  }

  function countItem(item, byApp) {
    const group = groupOf(item);
    const n = countedSoFar(group) + 1;
    // Her touch has seen the pop-in; counting mustn't replay it.
    if (item.classList.contains('dot')) item.classList.add('dot--settled');
    markCounted(item, n);
    // What she counts them for: fifteen, on a blue one.
    if (n === 15 && item.classList.contains('dot--b')) BLUE_FIFTEEN.finale(item);
    const finished = n === group.length;
    if (allCounted()) finishedAt = Date.now();
    if (finished && !reduceMotion) {
      group.forEach(function(it, i) {
        if (it.classList.contains('dot')) it.classList.add('dot--settled');
        it.style.animationDelay = (i * 30) + 'ms';
        it.classList.remove('is-popping');
        it.classList.add('is-hop');
      });
    }
    if (options && options.onCount) options.onCount(n, finished, !!byApp);
  }

  // ---- Count for me ----
  //
  // She loved the board counting by itself, so it's still there, on its own
  // button: one press counts aloud, a number appearing on each dot as it's
  // said, each number from 1 on its own the way her finger counts them. It's
  // one count shared with her finger. It carries on from whatever she has
  // counted (she's done 1 to 5, it says "six, seven"), and a touch on a dot
  // mid-count stops it and lets her take over from there. Pressing it again
  // mid-count does nothing rather than start it all over; once they're all
  // counted, it counts them afresh.
  function countForMe() {
    if (autoRun || session.isSessionEnded()) return;
    if (countable().length === 0) return;
    if (allCounted()) clearCounting();
    const todo = [];
    const words = [];
    countGroups().forEach(function(group) {
      let n = countedSoFar(group);
      const left = group.filter(function(it) { return !it.classList.contains('is-counted'); });
      BLUE_FIFTEEN.blueFifteenth(left, n + 1, function(it) { return it.classList.contains('dot--b'); });
      left.forEach(function(it) {
        n += 1;
        todo.push(it);
        words.push(CALC_NUMBER_WORDS[n]);
      });
    });
    const run = autoRun = Date.now();
    countBtn.classList.add('is-counting');
    speakSequence(words, {
      rates: words.map(function() { return 1; }),
      onPart: function(i) {
        if (autoRun !== run || todo[i].classList.contains('is-counted')) return;
        countItem(todo[i], true);
      },
      onEnd: function() {
        if (autoRun !== run) return;
        autoRun = 0;
        countBtn.classList.remove('is-counting');
      }
    });
  }

  function stopAuto() {
    if (!autoRun) return;
    autoRun = 0;
    countBtn.classList.remove('is-counting');
    cancelSpeech();
  }

  // Nothing to count (a clean screen in Free Play): the button steps out of
  // sight, keeping its place so nothing moves when it comes back.
  function syncCountBtn() {
    countBtn.classList.toggle('is-idle', countable().length === 0);
  }

  countBtn.addEventListener('click', function() {
    countForMe();
    countBtn.blur();
  });

  function sayAgain(item) {
    if (options && options.onRecount) options.onRecount(Number(item.textContent));
  }

  // A touch at (x, y). `sliding` is a finger already down and moving: that only
  // counts a dot it's well inside, never says one again, and never reaches, so
  // a tap that wobbles doesn't count the dot next door.
  function touchAt(x, y, sliding) {
    if (session.isSessionEnded()) return;
    const items = countable();
    if (items.length === 0) return;
    const on = itemOn(items, x, y, sliding ? 0.42 : 0.5);
    if (allCounted()) {
      if (sliding) return;
      // All counted. Just after, a touch only says that dot's number again;
      // later, a touch on a dot starts counting them all again from it.
      if (Date.now() - finishedAt < FINISHED_HOLD_MS) {
        if (on) sayAgain(on);
        return;
      }
      if (!on) return;
      clearCounting();
      countItem(on);
      return;
    }
    if (on && on.classList.contains('is-counted')) {
      if (!sliding) sayAgain(on);
      return;
    }
    const target = on || (sliding ? null : nearestUncounted(items, x, y));
    if (target) countItem(target);
  }

  let fingerId = null;
  el.addEventListener('pointerdown', function(ev) {
    if (ev.button > 0) return;
    fingerId = ev.pointerId;
    stopAuto();
    if (el.setPointerCapture) {
      try { el.setPointerCapture(ev.pointerId); } catch (e) { /* not capturable */ }
    }
    touchAt(ev.clientX, ev.clientY, false);
  });
  el.addEventListener('pointermove', function(ev) {
    if (ev.pointerId !== fingerId) return;
    touchAt(ev.clientX, ev.clientY, true);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(type) {
    el.addEventListener(type, function(ev) {
      if (ev.pointerId === fingerId) fingerId = null;
    });
  });
  // A tap mustn't leave a focus ring round the whole board.
  el.addEventListener('click', function() { el.blur(); });
  el.addEventListener('animationend', function(ev) {
    if (ev.animationName === 'count-pop') ev.target.classList.remove('is-popping');
    if (ev.animationName === 'dot-hop') {
      ev.target.classList.remove('is-hop');
      ev.target.style.animationDelay = '';
    }
  });

  // From a keyboard, Enter or space counts the next one along.
  el.addEventListener('keydown', function(ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    ev.preventDefault();
    ev.stopPropagation();
    stopAuto();
    if (countable().length === 0) return;
    if (allCounted()) clearCounting();
    const next = countable().filter(function(it) { return !it.classList.contains('is-counted'); })[0];
    if (next) countItem(next);
  });

  buildSlots(0);
  syncCountBtn();

  return {
    el: el,
    countBtn: countBtn,
    onPress: onPress,
    resolve: resolve,
    clear: clear,
    setRings: setRings,
    clearCounting: clearCounting,
    cancel: cancel
  };
}

// What the page does as she counts: say each number as she touches its dot
// (a "count for me" run says its own), and a chime once they're all counted.
function countingVoice(extra) {
  return {
    onCount: function(n, finished, byApp) {
      if (!byApp) speakText(CALC_NUMBER_WORDS[n], { rate: 1 });
      if (finished) audio.playChime();
      if (extra) extra();
    },
    onRecount: function(n) {
      if (CALC_NUMBER_WORDS[n]) speakText(CALC_NUMBER_WORDS[n], { rate: 1 });
      if (extra) extra();
    }
  };
}

function buildStage(modClass) {
  const stage = document.createElement('div');
  stage.className = 'calc-stage ' + modClass;
  const side = document.createElement('div');
  side.className = 'calc-side';
  stage.appendChild(side);
  appMain.appendChild(stage);
  return { stage: stage, side: side };
}

// ---- Free Play ---------------------------------------------------------------

function enterFreeplay() {
  const ui = buildStage('calc-stage--play');
  const board = buildDotsBoard(countingVoice());
  ui.side.appendChild(board.el);
  ui.side.appendChild(board.countBtn);

  const calc = buildCalculator({
    getRules: function() { return FREE_RULES; },
    wayOnAfterAnswer: function() { return CALC_CLEAR_KEY; },
    onPress: function(key, prev, next) {
      board.onPress(key, prev, next);
      speakKey(key, next);
      if (key !== '=') return;
      session.mutateStats(function(stats) {
        stats.playSums += 1;
        if (stats.playSeen.length < PLAY_SEEN_CAP) pushUniqueStruggle(stats.playSeen, equationText(next));
      });
      // The answer is the reward, so it gets seen and heard in full: every key
      // stays grey until the dots have landed and "equals seven" has been said.
      // Tapping on quickly used to start the next sum straight away and cut
      // both off.
      calc.setLocked(true);
      const spoken = speakText('equals ' + CALC_NUMBER_WORDS[next.result], { rate: 0.9, queue: true });
      let landed = false;
      let said = false;
      function unlockWhenDone() {
        if (!landed || !said || answerHold == null) return;
        clearTimeout(answerHold);
        answerHold = window.setTimeout(function() {
          answerHold = null;
          calc.setLocked(false);
        }, ANSWER_REST_MS);
      }
      // A fallback in case the speech never reports back (no voice, muted,
      // dropped): the keys always come back.
      answerHold = window.setTimeout(function() {
        landed = true;
        said = true;
        unlockWhenDone();
      }, ANSWER_HOLD_MAX_MS);
      whenSpoken(spoken, function() { said = true; unlockWhenDone(); });
      board.resolve(function() {
        BLUE_FIFTEEN.met(String(next.result));
        audio.playChime();
        landed = true;
        unlockWhenDone();
      });
    }
  });
  ui.stage.appendChild(calc.el);
  let answerHold = null;

  return {
    calc: calc,
    teardown: function() {
      clearTimeout(answerHold);
      answerHold = null;
      board.cancel();
      cancelSpeech();
    }
  };
}

// ---- Quiz ----------------------------------------------------------------------

function enterQuiz() {
  const ui = buildStage('calc-stage--make');

  const goal = document.createElement('div');
  goal.className = 'make-goal';
  const goalWord = document.createElement('span');
  goalWord.className = 'make-goal__word';
  goalWord.textContent = 'Make';
  const goalNum = document.createElement('span');
  goalNum.className = 'make-goal__num';
  const replay = document.createElement('button');
  replay.type = 'button';
  replay.className = 'calc-replay-btn';
  replay.setAttribute('aria-label', 'Hear the number again');
  replay.textContent = '🔊';
  goal.appendChild(goalWord);
  goal.appendChild(goalNum);
  goal.appendChild(replay);
  ui.side.appendChild(goal);

  const board = buildDotsBoard(countingVoice(function() { hint.poke(); }));
  board.el.classList.add('dots-board--goal');
  ui.side.appendChild(board.el);
  ui.side.appendChild(board.countBtn);

  let round = null;
  let rung = makeRung(0);
  let rules = makeRules(rung);
  let roundSums = 0;
  let roundSteppedAway = false;
  let roundHinted = false;
  let carriedFrom = null;
  const timers = [];

  function later(fn, ms) {
    const id = window.setTimeout(function() {
      const i = timers.indexOf(id);
      if (i !== -1) timers.splice(i, 1);
      fn();
    }, ms);
    timers.push(id);
  }

  function clearTimers() {
    timers.forEach(function(id) { clearTimeout(id); });
    timers.length = 0;
  }

  const calc = buildCalculator({
    getRules: function() { return rules; },
    wayOnAfterAnswer: function(state) { return round ? carryKeyToward(state.result, round.target, rules) : null; },
    onPress: onPress
  });
  ui.stage.appendChild(calc.el);

  // After two answers that weren't the number, or a long pause, the next key
  // along the way to it glows, picking up from whatever she has typed. Never
  // while an answer is being shown.
  const hint = createHintNudge({
    // A two-year-old stopping to think isn't stuck, and a round the hint had to
    // help with doesn't count towards moving up, so give her as long as Clock
    // Match does before stepping in.
    idleMs: QUIZ_HINT_IDLE_MS,
    isActive: function() { return currentMode === 'quiz' && !session.isSessionEnded(); },
    onFlash: function() {
      if (!round || calc.isLocked()) return;
      const key = hintKeyFor(calc.getState(), round.target, rules);
      if (!key || !calc.keyEls[key] || calc.keyEls[key].disabled) return;
      roundHinted = true;
      flashHintEl(calc.keyEls[key]);
    }
  });

  function sayTarget() {
    if (session.isSessionEnded() || !round) return;
    speakText('Make ' + CALC_NUMBER_WORDS[round.target] + '!', { rate: 0.88 });
  }

  function isSavedRound(saved, level) {
    if (!saved || saved.rung !== level || typeof saved.target !== 'number') return false;
    const r = makeRung(level);
    return saved.target >= r.min && saved.target <= r.max;
  }

  // The rung is read here and only here, so a round never changes under her.
  function newRound() {
    clearTimers();
    roundSums = 0;
    roundSteppedAway = false;
    roundHinted = false;
    carriedFrom = null;

    const level = makeLadder.getRung();
    rung = makeRung(level);
    const saved = loadRoundState(MAKE_STATE_KEY);
    if (isSavedRound(saved, level)) {
      round = { rung: level, target: saved.target };
    } else {
      const last = round ? round.target : null;
      const wantsFifteen = BLUE_FIFTEEN.on && rung.max >= 15 && last !== 15;
      round = { rung: level, target: wantsFifteen ? 15 : makeTarget(rung, Math.random, last) };
      saveRoundState(MAKE_STATE_KEY, round);
    }
    rules = makeRules(rung, round.target);

    goalNum.textContent = String(round.target);
    restartAnimation(goal, 'is-new');
    board.setRings(rung.rings ? round.target : 0);
    calc.setLocked(false);
    calc.reset();
    cancelSpeech();
    later(sayTarget, 280);
    hint.reset();
  }

  function onPress(key, prev, next) {
    board.onPress(key, prev, next);
    speakKey(key, next);
    const before = calcPhase(prev);
    if ((key === '+' || key === '-') && before === 'done') carriedFrom = prev.result;
    else if (before === 'done' || before === 'start') carriedFrom = null;
    if (key !== '=') {
      hint.poke();
      return;
    }
    // An answer. Nothing more can be pressed until the dots have landed.
    roundSums += 1;
    if (carriedFrom != null && isStepAway(carriedFrom, next.result, round.target)) roundSteppedAway = true;
    calc.setLocked(true);
    speakText('equals ' + CALC_NUMBER_WORDS[next.result], { rate: 0.9, queue: true });
    board.resolve(function() {
      if (session.isSessionEnded()) return;
      BLUE_FIFTEEN.met(String(next.result));
      if (next.result === round.target) onRight();
      else onOnTheWay();
    });
  }

  function onRight() {
    hint.stop();
    saveRoundState(MAKE_STATE_KEY, null);
    const outcome = makeRoundOutcome(roundSums, roundSteppedAway, roundHinted);
    session.mutateStats(function(stats) {
      stats.quizCorrect += 1;
      if (roundSums > 1) stats.quizCarried += 1;
      if (outcome === 'missed') pushUniqueStruggle(stats.quizStruggled, round.target);
    });
    makeLadder.recordRound(outcome);
    restartAnimation(goal, 'is-made');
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
    later(function() {
      if (!session.isSessionEnded()) newRound();
    }, 2600);
  }

  // The dots have landed and she can see it doesn't fit: a gap in the rings,
  // or one left over. That's no wrong answer, it's a step on the way, so no
  // X: the key that carries on toward the number glows (see wayOnAfterAnswer),
  // and a number still starts a fresh sum.
  function onOnTheWay() {
    hint.registerMiss();
    calc.setLocked(false);
  }

  replay.addEventListener('click', function() {
    sayTarget();
    hint.poke();
    replay.blur();
  });

  newRound();

  return {
    calc: calc,
    teardown: function() {
      clearTimers();
      board.cancel();
      hint.stop();
      cancelSpeech();
    }
  };
}

// ---- Summary, modes, page ------------------------------------------------------

function freePlaySummary(stats) {
  const body = createIntroBody(stats.playSums > 0
    ? 'You did ' + stats.playSums + ' ' + (stats.playSums === 1 ? 'sum' : 'sums') + ' on the calculator!'
    : 'You opened Free Play - press a number, plus or minus, and another number next time!');
  if (stats.playSeen.length > 0) {
    appendBodyNote(body, 'Some you tried:').style.fontWeight = '600';
    body.appendChild(createPillWrap(stats.playSeen, function(pill, text) { pill.textContent = text; }));
  }
  return body;
}

function quizSummary(stats) {
  const intro = stats.quizCorrect === 0
    ? 'You opened Quiz - make the number with the calculator next time!'
    : 'Quiz: ' + stats.quizCorrect + ' made' + (stats.quizCarried ? ', ' + stats.quizCarried + ' by carrying on from an answer' : '') + '.';
  const body = createIntroBody(intro);
  // Where she is on the ladder, in words: the only place it is ever said.
  appendBodyNote(body, makeRung(makeLadder.getRung()).note);
  if (stats.quizStruggled.length > 0) {
    appendBodyNote(body, stats.quizCorrect > 0 ? 'These took another try:' : 'These were tricky:').style.fontWeight = '600';
    body.appendChild(createPillWrap(stats.quizStruggled, function(pill, n) { pill.textContent = String(n); }));
  }
  return body;
}

function renderSummary(boardEl, stats) {
  if (stats.usedFreeplay) {
    appendScoreSection(boardEl, { modClass: 'score-section--free', icon: '🧮', title: 'Free Play', body: freePlaySummary(stats) });
  }
  if (stats.usedQuiz) {
    appendScoreSection(boardEl, { modClass: 'score-section--quiz', icon: '🎯', title: 'Quiz', body: quizSummary(stats) });
  }
  cancelSpeech();
}

function stopCalcGame() {
  cancelSpeech();
  if (activeMode && activeMode.teardown) activeMode.teardown();
  activeMode = null;
}

const session = createTimedSession({
  sessionKey: CALC_SESSION_KEY,
  statsKey: CALC_STATS_KEY,
  defaultStats: createCalcStats,
  normalizeStats: normalizeCalcStats,
  stopGame: stopCalcGame,
  renderSummary: renderSummary
});

function setMode(name) {
  if (session.isSessionEnded()) return;
  if (CALC_MODES.indexOf(name) === -1) name = 'freeplay';
  if (currentMode === name && activeMode != null) return;
  currentMode = name;
  rememberSessionMode(CALC_SESSION_KEY, currentMode);
  document.querySelectorAll('.mode-btn').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === name);
  });

  if (activeMode && activeMode.teardown) activeMode.teardown();
  activeMode = null;
  appMain.innerHTML = '';
  cancelSpeech();

  session.mutateStats(function(stats) {
    if (name === 'freeplay') stats.usedFreeplay = true;
    else if (name === 'quiz') stats.usedQuiz = true;
  });

  activeMode = name === 'quiz' ? enterQuiz() : enterFreeplay();
}

document.querySelectorAll('.mode-btn').forEach(function(btn) {
  btn.addEventListener('click', function() {
    setMode(btn.dataset.mode);
    btn.blur();
  });
});

// A keyboard works too, for a grown-up at a laptop. Only keys that are on do
// anything, exactly as with taps.
const KEYBOARD_KEYS = {
  '+': '+', '-': '-', '=': '=', Enter: '=',
  c: CALC_CLEAR_KEY, C: CALC_CLEAR_KEY, Escape: CALC_CLEAR_KEY, Backspace: CALC_CLEAR_KEY, Delete: CALC_CLEAR_KEY
};

document.addEventListener('keydown', function(ev) {
  if (!activeMode || !activeMode.calc || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  // Enter or space on a focused button already clicks it.
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.closest &&
      ev.target.closest('button, [role="button"]')) return;
  const key = /^[1-9]$/.test(ev.key) ? ev.key : KEYBOARD_KEYS[ev.key];
  if (!key) return;
  ev.preventDefault();
  if (activeMode.calc.press(key) && activeMode.calc.keyEls[key]) {
    restartAnimation(activeMode.calc.keyEls[key], 'is-pressed');
  }
});

initGamePage({
  session: session,
  stop: stopCalcGame,
  start: function() { setMode(readSessionMode(CALC_SESSION_KEY, 'freeplay')); },
  onResume: function() {
    stopCalcGame();
    const mode = currentMode || 'freeplay';
    currentMode = null;
    setMode(mode);
  }
});
