const stage = document.getElementById('app-main');
const wheel = document.getElementById('wheel');
const marker = document.getElementById('marker');
const guide = document.getElementById('guide');
const choices = document.getElementById('choices');
const bulb = document.getElementById('bulb');
const wish = document.getElementById('wish');
const strand = document.getElementById('strand');
const modeButtons = document.querySelectorAll('.mode-btn');
const LIGHT_KEY = 'ariaLightSession';
const presets = [
  { name: 'Red', hue: 0 }, { name: 'Orange', hue: 32 }, { name: 'Yellow', hue: 55 },
  { name: 'Green', hue: 128 }, { name: 'Blue', hue: 216 }, { name: 'Purple', hue: 280 }
];
const choiceCounts = [3, 4, presets.length];
const ladder = createLadderProgression({ storageKey: 'ariaLightLadder', rungs: choiceCounts.length });
const audio = createAudioFeedback();
setupInteractionUnlock([function() { audio.getAudioCtx(); }]);
let finger = null;
let selection = { hue: 55, radius: 1 };
let freeColor = selection;
let target = null;
let misses = 0;
let assisted = false;
let nextRound = null;

function shuffledDeck(items) {
  let deck = [];
  let last = null;
  return function () {
    if (!deck.length) deck = shuffleWith(items, Math.random);
    if (deck[0] === last) deck.push(deck.shift());
    last = deck.shift();
    return last;
  };
}

const shapes = Array.from(wish.querySelectorAll('path'));
const nextShape = shuffledDeck(shapes);
const nextColor = shuffledDeck(presets);

function stopLight() {
  finger = null;
  clearTimeout(nextRound);
  nextRound = null;
  hints.stop();
  guide.hidden = true;
  cancelSpeech();
  stage.classList.remove('matched', 'close');
}

const session = createTimedSession({
  sessionKey: LIGHT_KEY,
  statsKey: 'ariaLightStats',
  defaultStats: createLightStats,
  normalizeStats: function (saved) { return normalizeStatsBySchema(saved, createLightStats()); },
  stopGame: stopLight,
  renderSummary: function (board, stats) {
    if (stats.matched) appendScoreSection(board, {
      icon: '⭐', title: 'Match', body: stats.matched + ' matched, ' + stats.unassisted + ' on the first try without help'
    });
    if (stats.wheel) appendScoreSection(board, { icon: '🌈', title: 'Color wheel', body: String(stats.wheel) });
    if (stats.presets) appendScoreSection(board, { icon: '💡', title: 'Preset colors', body: String(stats.presets) });
  }
});

function lightColor({ hue, radius = 1 }) {
  return 'hsl(' + hue + ' 100% ' + (100 - 50 * radius) + '%)';
}

function colorName({ hue, radius }) {
  if (radius < 0.12) return 'White';
  if (hue < 16 || hue >= 345) return radius < 0.65 ? 'Pink' : 'Red';
  if (hue < 44) return 'Orange';
  if (hue < 73) return 'Yellow';
  if (hue < 165) return 'Green';
  if (hue < 194) return 'Turquoise';
  if (hue < 255) return 'Blue';
  if (hue < 298) return 'Purple';
  return 'Pink';
}

function positionOnWheel(element, { hue, radius }) {
  const angle = hue * Math.PI / 180;
  element.style.left = 50 + Math.sin(angle) * radius * 50 + '%';
  element.style.top = 50 - Math.cos(angle) * radius * 50 + '%';
}

function light({ hue, radius = 1 }) {
  selection = { hue, radius };
  stage.style.color = lightColor(selection);
  positionOnWheel(marker, selection);
  presets.forEach(function (preset, index) {
    choices.children[index].setAttribute('aria-pressed', String(radius === 1 && preset.hue === hue));
  });
  stage.classList.toggle('close', !!target && colorName(selection) === target.name);
}

function promptLight() {
  speakText('Make the light ' + target.name.toLowerCase() + '!');
}

const hints = createHintNudge({
  isActive: function () { return target && !nextRound && !session.isSessionEnded(); },
  onFlash: function (speak) {
    assisted = true;
    positionOnWheel(guide, { hue: target.hue, radius: 0.8 });
    guide.hidden = false;
    flashHintEl(guide);
    flashHintEl(choices.children[presets.indexOf(target)]);
    if (speak) promptLight();
  }
});

function dealLight() {
  nextRound = null;
  stage.classList.remove('matched');
  target = nextColor();
  const picture = nextShape();
  shapes.forEach(function (shape) { shape.toggleAttribute('hidden', shape !== picture); });
  wish.style.color = lightColor(target);
  wish.setAttribute('aria-label', 'Match ' + target.name);
  const others = presets.filter(function (preset) { return preset !== target; });
  const shown = shuffleWith(others, Math.random).slice(0, choiceCounts[ladder.getRung()] - 1);
  presets.forEach(function (preset, index) {
    const button = choices.children[index];
    button.hidden = preset !== target && !shown.includes(preset);
    button.classList.remove('hint-flash');
  });
  misses = 0;
  assisted = false;
  light({ hue: 0, radius: 0 });
  hints.reset();
  promptLight();
}

function finishMatch() {
  hints.stop();
  guide.hidden = true;
  cancelSpeech();
  ladder.recordRound(misses ? 'missed' : assisted ? 'assisted' : 'clean');
  session.mutateStats(function (stats) {
    stats.matched++;
    if (!misses && !assisted) stats.unassisted++;
  });
  choices.children[presets.indexOf(target)].classList.remove('hint-flash');
  stage.classList.add('matched');
  audio.playMatchTone();
  const box = bulb.getBoundingClientRect();
  const color = lightColor(selection);
  spawnConfetti({
    colors: [color, color, '#ffffff', '#ffd54f'], ownColors: true, count: 45,
    originLeft: (box.left + box.width / 2) / innerWidth * 100 + 'vw',
    originTop: (box.top + box.height * 0.4) / innerHeight * 100 + 'vh'
  });
  nextRound = setTimeout(function () {
    if (!session.endsHere()) dealLight();
  }, 1800);
}

function keepLight() {
  freeColor = selection;
  const saved = selection;
  const color = lightColor(saved);
  const existing = Array.from(strand.children).find(function (button) { return button.dataset.color === color; });
  if (existing) return;
  const bead = document.createElement('button');
  bead.type = 'button';
  bead.dataset.color = color;
  bead.style.color = color;
  bead.setAttribute('aria-label', 'Recall ' + colorName(saved));
  bead.addEventListener('click', function () {
    finger = null;
    freeColor = saved;
    light(saved);
    speakText(colorName(saved));
  });
  if (strand.childElementCount === 6) strand.firstElementChild.remove();
  strand.appendChild(bead);
}

function releaseColor() {
  const name = colorName(selection);
  if (nextRound) {
    speakText(name);
  } else if (!target) {
    keepLight();
    speakText(name);
  } else if (name === target.name) {
    finishMatch();
  } else {
    misses++;
    audio.playSoftTone();
    hints.registerMiss();
  }
}

function pick(event) {
  const box = wheel.getBoundingClientRect();
  const offset = function (distance) { return Math.abs(distance) < 1 ? 0 : distance * 2 / box.width; };
  const x = offset(event.clientX - box.left - box.width / 2);
  const y = offset(event.clientY - box.top - box.height / 2);
  light({ hue: (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360, radius: Math.min(1, Math.hypot(x, y)) });
}

wheel.addEventListener('pointerdown', function (event) {
  if (session.isSessionEnded()) return;
  if (nextRound) {
    clearTimeout(nextRound);
    if (session.endsHere()) return;
    dealLight();
  }
  finger = event.pointerId;
  wheel.setPointerCapture(finger);
  pick(event);
  if (target) hints.poke();
  else session.mutateStats(function (stats) { stats.wheel++; });
});
wheel.addEventListener('pointermove', function (event) {
  if (finger === event.pointerId && wheel.hasPointerCapture(finger)) pick(event);
});
wheel.addEventListener('pointerup', function (event) {
  if (finger !== event.pointerId) return;
  finger = null;
  releaseColor();
});
wheel.addEventListener('lostpointercapture', function (event) {
  if (finger === event.pointerId) finger = null;
});

function choose(preset) {
  if (session.isSessionEnded()) return;
  finger = null;
  light(preset);
  if (!target) session.mutateStats(function (stats) { stats.presets++; });
  releaseColor();
}

presets.forEach(function (preset) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', preset.name);
  button.style.backgroundColor = lightColor(preset);
  button.addEventListener('click', function () { choose(preset); });
  choices.appendChild(button);
});
bulb.addEventListener('click', function () {
  if (target) {
    if (nextRound) speakText(colorName(selection));
    else if (assisted) promptLight();
    else hints.showNow();
  } else {
    choose(presets.find(function (preset) { return preset.hue > selection.hue; }) || presets[0]);
  }
});
wish.addEventListener('click', function () {
  if (nextRound) speakText(target.name);
  else promptLight();
});

function setMode(mode) {
  if (session.isSessionEnded()) return;
  stopLight();
  rememberSessionMode(LIGHT_KEY, mode);
  modeButtons.forEach(function (button) { button.classList.toggle('active', button.dataset.mode === mode); });
  stage.dataset.mode = mode;
  strand.hidden = mode !== 'freeplay';
  wish.hidden = mode === 'freeplay';
  bulb.setAttribute('aria-label', wish.hidden ? 'Next color' : 'Show me');
  if (mode === 'match') {
    dealLight();
    return;
  }
  target = null;
  Array.from(choices.children).forEach(function (button) {
    button.hidden = false;
    button.classList.remove('hint-flash');
  });
  light(freeColor);
}

modeButtons.forEach(function (button) {
  button.addEventListener('click', function () {
    if (button.dataset.mode !== stage.dataset.mode && !session.endsHere()) setMode(button.dataset.mode);
  });
});

function startLight() {
  setMode(readSessionMode(LIGHT_KEY, 'match') === 'freeplay' ? 'freeplay' : 'match');
}

initGamePage({ session, stop: stopLight, start: startLight, onResume: startLight });
