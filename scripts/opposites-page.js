const modeBtns = document.querySelectorAll('.mode-btn');
const appMain = document.getElementById('app-main');
const oppositeGrid = document.getElementById('opposite-grid');
const chaseArena = document.getElementById('chase-arena');
const askEl = document.getElementById('opposite-ask');
const askedEl = document.getElementById('opposite-asked');
const answerEl = document.getElementById('opposite-answer');
const MODE_SESSION_KEY = 'ariaOppositesSession';
const ASK_GAP_PX = 10;
const QUIZ_COUNTS = [2, 3, 4, 6];
const quizLadder = createLadderProgression({
  storageKey: 'ariaOppositesLadder',
  rungs: QUIZ_COUNTS.length
});
const solved = new Set();
let quizChoices = null;

let activity = null;
let wanted = null;

function renderOppositePill(pill, key) {
  const item = OPPOSITES.find(function(one) { return one.key === key; });
  pill.innerHTML = item.svgMarkup;
  pill.setAttribute('title', item.name);
}

function renderSummary(board, stats) {
  renderThreeModeSummary(board, stats, buildModeSummaryConfig({
    freeplay: {
      countField: 'freeOpposites',
      countMessage: function(count) {
        return 'You explored opposites ' + count + ' ' + (count === 1 ? 'time' : 'times') + '!';
      }
    },
    quiz: {
      message: function(info) {
        if (info.correct > 0) {
          return 'Nice work - ' + info.correct + ' quiz ' + (info.correct === 1 ? 'round' : 'rounds') + ' solved!';
        }
        return 'You were practicing - keep going next time!';
      },
      struggledLabel: function(info) {
        return info.correct > 0
          ? 'These took an extra try (you got them!):'
          : 'These opposites needed another try:';
      },
      renderPill: renderOppositePill
    },
    chase: {
      message: function(info) {
        if (info.correct > 0) {
          return 'You caught the opposite ' + info.correct + ' ' + (info.correct === 1 ? 'time' : 'times') + '!';
        }
        return 'You were chasing - nice effort!';
      },
      perfectMessage: 'No mix-ups - sharp tapping! 🎯',
      struggledLabel: function(info) {
        return info.correct > 0
          ? 'These needed another tap or two:'
          : 'These were tricky to catch:';
      },
      renderPill: renderOppositePill
    }
  }));
  cancelSpeech();
}

function stopOppositesGame() {
  if (activity) activity.stop();
}

const session = createTimedSession({
  sessionKey: MODE_SESSION_KEY,
  statsKey: 'ariaOppositesStats',
  defaultStats: function() { return createModeStats('freeOpposites'); },
  normalizeStats: function(parsed) { return normalizeModeStats(parsed, 'freeOpposites'); },
  stopGame: stopOppositesGame,
  renderSummary
});

const audio = createAudioFeedback();
const thumbsDown = createThumbsDownController();

setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

function tileOf(item) {
  return oppositeGrid.children[OPPOSITES.indexOf(item)];
}

function pop(el) {
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

function dealOpposites(answer) {
  const count = QUIZ_COUNTS[quizLadder.getRung()];
  const choices = [answer];
  for (const item of shuffleWith(OPPOSITES, Math.random)) {
    if (item === answer || choices.includes(oppositeOf(item))) continue;
    choices.push(item);
    if (choices.length === count) break;
  }
  return shuffleWith(choices, Math.random);
}

function showChoices(choices) {
  oppositeGrid.dataset.count = choices.length;
  OPPOSITES.forEach(function(item) {
    const tile = tileOf(item);
    const index = choices.indexOf(item);
    tile.hidden = index < 0;
    tile.style.order = index;
  });
}

function showAsk(answer) {
  wanted = answer;
  askedEl.innerHTML = oppositeOf(answer).svgMarkup;
  answerEl.innerHTML = '';
  answerEl.classList.remove('is-filled', 'pop');
}

function fillAsk(answer) {
  answerEl.innerHTML = answer.svgMarkup;
  answerEl.classList.add('is-filled');
  pop(answerEl);
  speakText(answer.name, { rate: 0.88 });
}

function askFor(answer) {
  if (session.isSessionEnded()) return;
  speakText('Find the opposite of ' + oppositeOf(answer).name.toLowerCase() + '!', { rate: 0.88 });
}

function nameBoth(item) {
  const other = oppositeOf(item);
  if (!speakText(item.name, { rate: 0.88 })) return;
  const second = speakText(other.name, { rate: 0.88, queue: true });
  if (second) second.addEventListener('start', function() { pop(tileOf(other)); });
}

askEl.addEventListener('click', function() {
  if (answerEl.classList.contains('is-filled')) speakText(wanted.name, { rate: 0.88 });
  else askFor(wanted);
  askEl.blur();
});

activity = createCollectionActivity({
  items: OPPOSITES,
  session,
  feedback: { audio, showCelebrationEmojis, spawnConfetti },
  promptItem: function(index) {
    if (activity.getMode() !== 'freeplay') askFor(OPPOSITES[index]);
  },
  stopPrompt: cancelSpeech,
  freeplayStatField: 'freeOpposites',
  getTargetKey: function(item) { return item.key; },
  renderTile: function(item) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opposite-tile';
    btn.setAttribute('aria-label', item.name);
    btn.innerHTML = item.svgMarkup + '<span class="opposite-tile__name">' + item.name + '</span>';
    return btn;
  },
  createChaseElement: function(item) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'chase-opposite';
    el.setAttribute('aria-label', item.name);
    el.innerHTML = item.svgMarkup;
    return el;
  },
  sizeChaseElement: function(el, params) {
    el.style.width = params.cardVmin + 'vmin';
    el.style.height = params.cardVmin + 'vmin';
  },
  getChaseParams: function(difficulty) {
    const count = Math.min(3 + Math.floor(difficulty / 2), 8);
    return {
      count: count,
      speed: Math.min(100 + difficulty * 10, 160),
      cardVmin: 26 - count * 1.2
    };
  },
  chaseItemWeight: function(item, difficulty, target) { return item === oppositeOf(target) ? 0 : 1; },
  chaseTop: function() { return askEl.getBoundingClientRect().bottom + ASK_GAP_PX; },
  gridQuizClass: 'opposite-grid--quiz',
  thumbsDown,
  confetti: { colors: RAINBOW_PALETTE },
  modeSessionKey: MODE_SESSION_KEY,
  dom: { modeBtns, appMain, grid: oppositeGrid, chaseArena },
  onModeEnter: function(mode) {
    askEl.hidden = mode === 'freeplay';
    if (mode === 'freeplay') showChoices(OPPOSITES);
  },
  onFreeplayInteract: nameBoth,
  quizItemWeight: function(item) { return solved.has(item) ? 0 : 1; },
  onQuizStart: function(answer) {
    showAsk(answer);
    if (!quizChoices) quizChoices = dealOpposites(answer);
    showChoices(quizChoices);
  },
  onQuizRoundResolved: function(round) {
    fillAsk(round.item);
    quizChoices = null;
    solved.add(round.item);
    if (solved.size === OPPOSITES.length) solved.clear();
    quizLadder.recordRound(!round.firstTry ? 'missed' : round.hinted ? 'assisted' : 'clean');
  },
  onChaseStart: function(answer) {
    askEl.hidden = false;
    showAsk(answer);
  },
  onChaseCaught: fillAsk
});

initGamePage({
  session: session,
  stop: stopOppositesGame,
  start: function() { activity.setMode(readSessionMode(MODE_SESSION_KEY, 'quiz')); },
  onResume: function() { activity.resume(); }
});
