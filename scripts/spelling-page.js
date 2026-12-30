// Spelling game — four modes, all in this file:
//   Free Play — build any valid 3-letter word on a prefix-constrained QWERTY
//               keyboard (keys disable to only those extending toward a real
//               word), then speak it and show the picture.
//   Quiz      — show a word, pick the matching picture from three choices. Says
//               the word's letters aloud, lighting each in its slot colour as it
//               is spoken, with less said around them the better she is doing
//               (see QUIZ_RUNGS in shared/word-logic.js).
//   Read It   — show a picture and say the word, pick the matching written
//               word from three choices (Quiz's inverse). Distractors avoid
//               look-alike spellings, like Clock's Quiz avoids near times.
//   Spell It  — show a picture and say the word; child types it with gentle
//               per-letter feedback that keeps correct progress.

const modeBtns = document.querySelectorAll('.mode-btn');
const spellHint = document.getElementById('spell-hint');
const spellPicture = document.getElementById('spell-picture');
const spellImg = document.getElementById('spell-img');
const spellSlots = document.getElementById('spell-slots');
const spellChoices = document.getElementById('spell-choices');
const keyboardEl = document.getElementById('keyboard');

const SPELLING_SESSION_KEY = 'ariaSpellingSession';
const SPELLING_STATS_KEY = 'ariaSpellingStats';
const KEY_LETTERS = 'QWERTYUIOPASDFGHJKLZXCVBNM';
const WORD_LEN = 3;
const isTouch = window.matchMedia('(pointer: coarse)').matches;
const FREEPLAY_HINT = isTouch ? 'Tap letters to make a word!' : 'Type the letters to make a word!';

const WORDS = SPELLING_WORDS.map(function(w) { return w.word.toUpperCase(); });
const IMG_FOR = {};
SPELLING_WORDS.forEach(function(w) { IMG_FOR[w.word.toUpperCase()] = 'assets/spelling/' + w.img; });

let mode = 'freeplay';
let typed = '';
let locked = false;
let resetTimer = null;
let quizTargetIndex = -1;
let quizLocked = false;
let spellTargetIndex = -1;
let readTargetIndex = -1;
let readLocked = false;

// How much Quiz says at the start of a round, on the ladder in shared/word-logic.js.
// Three clean rounds climb a rung (less is said); two messy ones drop back, which is
// deliberately quicker so a child who is struggling is caught fast. Remembered
// between visits and never named to her: the round just sounds different.
const quizLadder = createLadderProgression({
  storageKey: 'ariaSpellingQuizRung',
  rungs: QUIZ_RUNGS.length,
  promoteAfter: 3,
  demoteAfter: 2
});
// What the round in front of her has cost so far, for scoring it when she solves it.
let quizRoundMissed = false;
let quizRoundHinted = false;

// Read It's own ladder (READ_RUNGS in shared/word-logic.js): how much it says,
// and whether the cards all start with different letters. Same terms as Quiz.
const readLadder = createLadderProgression({
  storageKey: 'ariaSpellingReadRung',
  rungs: READ_RUNGS.length,
  promoteAfter: 3,
  demoteAfter: 2
});
let readRoundMissed = false;
let readRoundHinted = false;

// Quiz and Read It rest their cards after a wrong pick, as long as the X is
// up, then say the round again (createWrongPause in shared/feedback.js).
const wrongPause = createWrongPause();
// Wrong picks this round. The second one is also the one that starts the hint
// nudge, which speaks the full help itself, so the round isn't said again over
// it then. (HINT_MISSES matches createHintNudge's default missThreshold.)
const HINT_MISSES = 2;
let roundMisses = 0;

function sayAgainAfterMiss() {
  return roundMisses !== HINT_MISSES;
}

function renderSummary(board, stats) {
  appendScoreSection(board, {
    modClass: 'score-section--free',
    icon: '✏️',
    title: 'Free Play',
    body: stats.freeWords > 0
      ? 'You spelled ' + stats.freeWords + ' ' + (stats.freeWords === 1 ? 'word' : 'words') + '! 🎉'
      : 'You opened Free Play - tap letters to build words next time!'
  });
  if (stats.usedQuiz || stats.quizCorrect > 0) {
    const body = createIntroBody(stats.quizCorrect > 0
      ? 'You found ' + stats.quizCorrect + ' ' + (stats.quizCorrect === 1 ? 'picture' : 'pictures') + '!'
      : 'You opened Quiz - match the word to its picture next time!');
    // How much help she is on, in words: the only place it is ever spelled out.
    appendBodyNote(body, quizRung(quizLadder.getRung()).note);
    appendScoreSection(board, {
      modClass: 'score-section--quiz',
      icon: '🧩',
      title: 'Quiz',
      body: body
    });
  }
  if (stats.usedRead || stats.readCorrect > 0) {
    const body = createIntroBody(stats.readCorrect > 0
      ? 'You read ' + stats.readCorrect + ' ' + (stats.readCorrect === 1 ? 'word' : 'words') + '!' +
        (stats.readWrong ? ' (' + stats.readWrong + ' ' + (stats.readWrong === 1 ? 'oops tap' : 'oops taps') + ')' : '')
      : 'You opened Read It - pick the word that matches the picture next time!');
    appendBodyNote(body, readRung(readLadder.getRung()).note);
    appendScoreSection(board, {
      modClass: 'score-section--read',
      icon: '📖',
      title: 'Read It',
      body: body
    });
  }
  if (stats.usedSpell || stats.spellCorrect > 0) {
    appendScoreSection(board, {
      modClass: 'score-section--spell',
      icon: '✏️',
      title: 'Spell It',
      body: stats.spellCorrect > 0
        ? 'You spelled ' + stats.spellCorrect + ' ' + (stats.spellCorrect === 1 ? 'word' : 'words') + ' from pictures!'
        : 'You opened Spell It - sound out the word next time!'
    });
  }
  cancelSpeech();
}

function stopGame() {
  cancelSpeech();
  if (resetTimer != null) {
    clearTimeout(resetTimer);
    resetTimer = null;
  }
  thumbsDown.hide();
  hint.stop();
  wrongPause.stop();
}

const session = createTimedSession({
  sessionKey: SPELLING_SESSION_KEY,
  statsKey: SPELLING_STATS_KEY,
  defaultStats: createSpellingStats,
  normalizeStats: normalizeSpellingStats,
  stopGame: stopGame,
  renderSummary: renderSummary
});

const audio = createAudioFeedback();
const thumbsDown = createThumbsDownController();
setupInteractionUnlock([function() { audio.getAudioCtx(); }]);

// Quiz shows its word as static slots. While the word is being said, each slot
// lights up in its own colour (green / red / blue, the same first / middle / last
// colours as everywhere else in Spelling) as its letter is spoken, and settles
// back to a muted grey once the speaking is over: still readable, but plainly not
// something to press. Read It has no slots on screen, so this does nothing there.
const ALL_SLOTS = [0, 1, 2];
function lightSpokenLetters(lit) {
  Array.prototype.forEach.call(spellSlots.children, function(slot, i) {
    slot.classList.toggle('speaking', lit.indexOf(i) !== -1);
  });
}

// Says a round's words aloud (see quizSpeech: the letters, with the word and the
// question around them depending on the rung), lighting each part's slots as it is
// spoken. With no rung it says the fullest version, "dad … d a d … dad", which is
// what a hint replay wants. The separate utterances give the pauses between each.
function speakWordThenSpell(word, rung) {
  const parts = quizSpeech(word, rung || QUIZ_HELP);
  lightSpokenLetters([]);
  speakSequence(parts.map(function(p) { return p.text; }), {
    rates: parts.map(function(p) { return p.letter ? 0.7 : 0.85; }),
    onPart: function(i) { lightSpokenLetters(parts[i].lit); },
    onEnd: function() { lightSpokenLetters([]); }
  });
}

// The visual pulse repeats; the spoken help only fires when `speak` is true
// (the first flash of a nudge) so the hint never drones on audibly. It used to
// speak on every wrong tap as well, which handed her the word spelled out each
// time she guessed — and a guess cut it off after the first word, so tapping
// fast came out as "mom … mom … mom". A wrong pick now rests the cards and then
// says the round again, no more than it said to begin with.
function flashSpellingHint(speak) {
  if (mode === 'quiz') {
    quizRoundHinted = true;
    flashHintEl(spellChoices.querySelector('[data-word="' + WORDS[quizTargetIndex] + '"]'));
    if (speak) speakWordThenSpell(WORDS[quizTargetIndex]);
  } else if (mode === 'read') {
    readRoundHinted = true;
    flashHintEl(spellChoices.querySelector('[data-word="' + WORDS[readTargetIndex] + '"]'));
    if (speak) speakReadPrompt(WORDS[readTargetIndex], READ_HELP);
  } else if (mode === 'spell') {
    flashHintEl(keyEls[WORDS[spellTargetIndex][typed.length]]);
  }
}

const hint = createHintNudge({
  onFlash: flashSpellingHint,
  isActive: function() {
    return !session.isSessionEnded() && (mode === 'quiz' || mode === 'spell' || mode === 'read');
  }
});

// allowedNext(prefix, words) and isLookAlike(a, b) live in shared/word-logic.js
// so they can be unit-tested; this script is loaded after it.

const keyEls = {};
function buildKeyboard() {
  keyboardEl.innerHTML = '';
  KEY_LETTERS.split('').forEach(function(ch) {
    const btn = document.createElement('button');
    btn.className = 'key';
    btn.textContent = ch;
    btn.dataset.key = ch;
    btn.addEventListener('click', function() { pressLetter(ch); });
    keyEls[ch] = btn;
    keyboardEl.appendChild(btn);
  });
}

function renderSlots() {
  // Keep the keyboard glow color in sync with the slot being filled.
  keyboardEl.dataset.pos = typed.length;
  spellSlots.innerHTML = '';
  // In Spell It, preview the next letter as faint "ghost" text so a child who
  // can't spell yet still knows which letter to look for.
  const ghostWord = (mode === 'spell' && spellTargetIndex >= 0) ? WORDS[spellTargetIndex] : null;
  for (let i = 0; i < WORD_LEN; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    if (i < typed.length) {
      slot.classList.add('filled');
      slot.textContent = typed[i];
    } else if (i === typed.length && !locked) {
      slot.classList.add('active');
      if (ghostWord) {
        slot.classList.add('ghost');
        slot.textContent = ghostWord[i];
      }
    }
    spellSlots.appendChild(slot);
  }
  updateNextKeyHint();
}

// Glow the next letter's key on the on-screen keyboard (Spell It only) so a
// child can match the ghost letter to the key they need to tap.
function updateNextKeyHint() {
  KEY_LETTERS.split('').forEach(function(ch) { keyEls[ch].classList.remove('next-key'); });
  if (mode !== 'spell' || locked || spellTargetIndex < 0 || typed.length >= WORD_LEN) return;
  const ch = WORDS[spellTargetIndex][typed.length];
  if (keyEls[ch]) keyEls[ch].classList.add('next-key');
}

function updateKeys() {
  const allow = allowedNext(typed, WORDS);
  KEY_LETTERS.split('').forEach(function(ch) {
    keyEls[ch].classList.toggle('disabled', locked || !allow[ch]);
  });
}

// Each typed letter is said. The first one replaces whatever was being said
// (the word she was given, say); the later ones wait their turn behind it, so a
// quick "c-a-t" is heard as three letters rather than the last one, and the
// second "g" of "egg" isn't dropped for being the same sound as the first.
function speakLetter(ch) {
  speakText(ch.toLowerCase(), { rate: 0.85, queue: typed.length > 1 });
}

function pressLetter(ch) {
  if (locked) return;
  if (mode === 'freeplay') {
    if (!allowedNext(typed, WORDS)[ch]) return;
    typed += ch;
    speakLetter(ch);
    renderSlots();
    if (typed.length === WORD_LEN) completeWord(typed);
    else updateKeys();
  } else if (mode === 'spell') {
    spellPressLetter(ch);
  }
}

function completeWord(word) {
  locked = true;
  renderSlots();
  updateKeys();
  session.mutateStats(function(stats) {
    stats.freeWords += 1;
    stats.usedFreeplay = true;
  });
  // The third letter was just spoken like the first two. Saying the whole word
  // right away would cancel that letter's speech (the child never hears it), so
  // hold a beat first, THEN reveal the picture and say the word.
  resetTimer = window.setTimeout(function() {
    resetTimer = null;
    revealFreeplayWord(word);
  }, 950);
}

// Free Play's picture arrives above the word she just built, and making room
// for it moved the letters down in one jump. Instead the letters glide to their
// new place while the picture grows in, and glide back up when it goes: measure
// where they are, change the layout, then play them back from where they were.
const GLIDE_MS = 380;
const PICTURE_LEAVE_MS = 220;
const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function glideWhileLayoutChanges(els, changeLayout) {
  const before = els.map(function(el) { return el.getBoundingClientRect().top; });
  changeLayout();
  if (reduceMotion) return;
  els.forEach(function(el, i) {
    const dy = before[i] - el.getBoundingClientRect().top;
    if (!dy || typeof el.animate !== 'function') return;
    el.animate([
      { transform: 'translateY(' + dy + 'px)' },
      { transform: 'translateY(0)' }
    ], { duration: GLIDE_MS, easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)' });
  });
}

function revealFreeplayWord(word) {
  spellImg.src = IMG_FOR[word];
  spellImg.alt = word.toLowerCase();
  glideWhileLayoutChanges([spellSlots], function() {
    spellPicture.classList.remove('is-leaving');
    spellPicture.classList.add('is-visible');
  });
  spellPicture.setAttribute('aria-hidden', 'false');
  spellHint.textContent = '';
  // Queued, like the letters: if she typed fast the last letter may still be
  // being said, and the word follows it rather than cutting it off.
  speakText(word.toLowerCase(), { rate: 0.85, queue: true });
  // No celebration in Free Play: the chime, confetti, and 🎉 always travel
  // together and are reserved for answering a question right (Quiz, Read It,
  // Spell It). Free Play isn't a question — it just shows the word it built
  // and says it.
  resetTimer = window.setTimeout(function() {
    if (session.endsHere()) return;
    // The picture fades and shrinks away first, then the letters glide back up.
    spellPicture.classList.add('is-leaving');
    resetTimer = window.setTimeout(function() {
      resetTimer = null;
      typed = '';
      locked = false;
      glideWhileLayoutChanges([spellSlots, spellHint], function() {
        spellPicture.classList.remove('is-visible', 'is-leaving');
        spellHint.textContent = FREEPLAY_HINT;
      });
      spellPicture.setAttribute('aria-hidden', 'true');
      renderSlots();
      updateKeys();
    }, reduceMotion ? 0 : PICTURE_LEAVE_MS);
  }, 2200);
}

// Render a word as static (non-typed) filled slots — used as the Quiz prompt.
function renderWord(word) {
  spellSlots.innerHTML = '';
  for (let i = 0; i < WORD_LEN; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot shown';
    slot.textContent = word[i];
    spellSlots.appendChild(slot);
  }
}

function buildChoiceIndices(targetIdx) {
  const idxs = [targetIdx];
  while (idxs.length < 3 && idxs.length < WORDS.length) {
    const r = Math.floor(Math.random() * WORDS.length);
    if (idxs.indexOf(r) === -1) idxs.push(r);
  }
  for (let i = idxs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = idxs[i];
    idxs[i] = idxs[j];
    idxs[j] = tmp;
  }
  return idxs;
}

function renderChoices(indices, target) {
  spellChoices.innerHTML = '';
  indices.forEach(function(idx) {
    const word = WORDS[idx];
    const btn = document.createElement('button');
    btn.className = 'choice';
    btn.dataset.word = word;
    const img = document.createElement('img');
    img.src = IMG_FOR[word];
    img.alt = '';
    btn.appendChild(img);
    const name = document.createElement('span');
    name.className = 'picture-card__name';
    name.textContent = word.toLowerCase();
    btn.appendChild(name);
    btn.addEventListener('click', function() { onChoice(word, btn, target); });
    spellChoices.appendChild(btn);
  });
}

// The line at the top of the screen. She can't read it yet: what tells her to touch
// a picture is the spoken question, on the rungs that still ask it.
const QUIZ_PROMPT = 'Find the picture!';
const QUIZ_STATE_KEY = SPELLING_SESSION_KEY + ':quiz';
const SPELL_STATE_KEY = SPELLING_SESSION_KEY + ':spell';
const READ_STATE_KEY = SPELLING_SESSION_KEY + ':read';

// The rung is read here and only here, so it can only change between rounds.
function announceQuizRound(target) {
  roundMisses = 0;
  quizRoundMissed = false;
  quizRoundHinted = false;
  spellHint.textContent = QUIZ_PROMPT;
  speakWordThenSpell(target, quizRung(quizLadder.getRung()));
  hint.reset();
}

function startQuizRound() {
  if (session.isSessionEnded() || mode !== 'quiz') return;
  wrongPause.stop();
  quizLocked = false;
  thumbsDown.hide();

  const saved = loadRoundState(QUIZ_STATE_KEY);
  if (saved && isValidIndex(saved.targetIndex, WORDS.length) &&
      isValidIndexArray(saved.choiceIndices, 3, WORDS.length)) {
    quizTargetIndex = saved.targetIndex;
    const target = WORDS[quizTargetIndex];
    renderWord(target);
    renderChoices(saved.choiceIndices, target);
    announceQuizRound(target);
    return;
  }

  let next;
  do {
    next = Math.floor(Math.random() * WORDS.length);
  } while (WORDS.length > 1 && next === quizTargetIndex);
  quizTargetIndex = next;
  const choiceIndices = buildChoiceIndices(quizTargetIndex);
  saveRoundState(QUIZ_STATE_KEY, { targetIndex: quizTargetIndex, choiceIndices: choiceIndices });
  const target = WORDS[quizTargetIndex];
  renderWord(target);
  renderChoices(choiceIndices, target);
  announceQuizRound(target);
}

function onChoice(word, btn, target) {
  if (quizLocked || mode !== 'quiz' || wrongPause.isResting()) return;
  if (word === target) {
    quizLocked = true;
    hint.stop();
    saveRoundState(QUIZ_STATE_KEY, null);
    // Solved with no wrong tap and no hint is evidence she can manage with less
    // said. A wrong tap sets her back. A round she only solved once the hint
    // flashed proves neither, so it passes through (see shared/progression.js).
    quizLadder.recordRound(quizRoundMissed ? 'missed' : quizRoundHinted ? 'assisted' : 'clean');
    btn.classList.add('correct');
    // Celebrate the instant she taps: cut off whatever is still being said or
    // spelled first. Leaving it to speakText isn't enough — a hint replay opens
    // with this very word, so speakText treats it as already being said and skips
    // it, and the spelling carried on to the end with the celebration unheard.
    cancelSpeech();
    thumbsDown.hide();
    lightSpokenLetters(ALL_SLOTS);
    audio.playChime();
    speakText(target.toLowerCase(), { rate: 0.85 });
    spawnConfetti();
    session.mutateStats(function(stats) {
      stats.quizCorrect += 1;
      stats.usedQuiz = true;
    });
    resetTimer = window.setTimeout(function() {
      if (!session.endsHere()) startQuizRound();
    }, 2000);
  } else {
    btn.classList.add('wrong');
    window.setTimeout(function() { btn.classList.remove('wrong'); }, 500);
    thumbsDown.show();
    audio.playBuzzer();
    quizRoundMissed = true;
    roundMisses += 1;
    session.mutateStats(function(stats) {
      stats.quizWrong += 1;
      pushUniqueStruggle(stats.quizStruggled, target);
    });
    hint.registerMiss();
    wrongPause.start(spellChoices, function() {
      if (mode === 'quiz' && !quizLocked && sayAgainAfterMiss()) speakWordThenSpell(target, quizRung(quizLadder.getRung()));
    });
  }
}

function enterQuiz() {
  typed = '';
  locked = false;
  spellPicture.classList.remove('is-visible');
  spellPicture.setAttribute('aria-hidden', 'true');
  keyboardEl.style.display = 'none';
  spellChoices.classList.add('is-visible');
  spellChoices.setAttribute('aria-hidden', 'false');
  startQuizRound();
}

// ---- Read It (Quiz's inverse: picture prompt → pick the written word) ----

// The two wrong words come from readDistractors (shared/word-logic.js): never a
// look-alike (cat/can), and on all but the top rung no card starts with the same
// letter as another, so the first letter is enough to find the word.
function buildWordChoiceIndices(targetIdx, rung) {
  const target = WORDS[targetIdx];
  const idxs = [targetIdx].concat(readDistractors(target, WORDS, rung).map(function(w) {
    return WORDS.indexOf(w);
  }));
  for (let i = idxs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = idxs[i];
    idxs[i] = idxs[j];
    idxs[j] = tmp;
  }
  return idxs;
}

// What Read It says, at `rung`: the word, then (lower down the ladder) its
// letters or its first letter, as separate utterances with the letters slower.
function speakReadPrompt(word, rung) {
  const parts = readSpeech(word, rung);
  speakSequence(parts.map(function(p) { return p.text; }), {
    rates: parts.map(function(p) { return p.letter ? 0.7 : 0.85; })
  });
}

function renderWordChoices(indices, target) {
  spellChoices.innerHTML = '';
  indices.forEach(function(idx) {
    const word = WORDS[idx];
    const btn = document.createElement('button');
    btn.className = 'choice choice--word';
    btn.dataset.word = word;
    btn.textContent = word;
    btn.addEventListener('click', function() { onWordChoice(word, btn, target); });
    spellChoices.appendChild(btn);
  });
}

// Show the picture and say the round's prompt at the rung she's on. The rung is
// read here and only here, so a round never changes under her.
function showReadPrompt(target) {
  spellSlots.innerHTML = '';
  spellImg.src = IMG_FOR[target];
  spellImg.alt = '';
  spellPicture.classList.add('is-visible');
  spellPicture.setAttribute('aria-hidden', 'false');
  spellHint.textContent = 'Find the word!';
  roundMisses = 0;
  readRoundMissed = false;
  readRoundHinted = false;
  speakReadPrompt(target, readRung(readLadder.getRung()));
  hint.reset();
}

function startReadRound() {
  if (session.isSessionEnded() || mode !== 'read') return;
  wrongPause.stop();
  readLocked = false;
  thumbsDown.hide();

  const saved = loadRoundState(READ_STATE_KEY);
  if (saved && isValidIndex(saved.targetIndex, WORDS.length) &&
      isValidIndexArray(saved.choiceIndices, 3, WORDS.length)) {
    readTargetIndex = saved.targetIndex;
    const target = WORDS[readTargetIndex];
    renderWordChoices(saved.choiceIndices, target);
    showReadPrompt(target);
    return;
  }

  let next;
  do {
    next = Math.floor(Math.random() * WORDS.length);
  } while (WORDS.length > 1 && next === readTargetIndex);
  readTargetIndex = next;
  const choiceIndices = buildWordChoiceIndices(readTargetIndex, readRung(readLadder.getRung()));
  saveRoundState(READ_STATE_KEY, { targetIndex: readTargetIndex, choiceIndices: choiceIndices });
  const target = WORDS[readTargetIndex];
  renderWordChoices(choiceIndices, target);
  showReadPrompt(target);
}

function onWordChoice(word, btn, target) {
  if (readLocked || mode !== 'read' || wrongPause.isResting()) return;
  if (word === target) {
    readLocked = true;
    hint.stop();
    saveRoundState(READ_STATE_KEY, null);
    readLadder.recordRound(readRoundMissed ? 'missed' : readRoundHinted ? 'assisted' : 'clean');
    btn.classList.add('correct');
    cancelSpeech();
    thumbsDown.hide();
    audio.playChime();
    speakText(target.toLowerCase(), { rate: 0.85 });
    spawnConfetti();
    session.mutateStats(function(stats) {
      stats.readCorrect += 1;
      stats.usedRead = true;
    });
    resetTimer = window.setTimeout(function() {
      if (!session.endsHere()) startReadRound();
    }, 2000);
  } else {
    btn.classList.add('wrong');
    window.setTimeout(function() { btn.classList.remove('wrong'); }, 500);
    thumbsDown.show();
    audio.playBuzzer();
    readRoundMissed = true;
    roundMisses += 1;
    session.mutateStats(function(stats) {
      stats.readWrong += 1;
      pushUniqueStruggle(stats.readStruggled, target);
    });
    hint.registerMiss();
    wrongPause.start(spellChoices, function() {
      if (mode === 'read' && !readLocked && sayAgainAfterMiss()) speakReadPrompt(target, readRung(readLadder.getRung()));
    });
  }
}

function enterRead() {
  typed = '';
  locked = false;
  keyboardEl.style.display = 'none';
  spellChoices.classList.add('is-visible');
  spellChoices.setAttribute('aria-hidden', 'false');
  startReadRound();
}

function enableAllKeys() {
  KEY_LETTERS.split('').forEach(function(ch) { keyEls[ch].classList.remove('disabled'); });
}

function flashSlotWrong(pos) {
  const slot = spellSlots.children[pos];
  if (!slot) return;
  slot.classList.remove('wrong');
  void slot.offsetWidth;
  slot.classList.add('wrong');
  window.setTimeout(function() { slot.classList.remove('wrong'); }, 450);
}

function spellPressLetter(ch) {
  if (locked) return;
  const target = WORDS[spellTargetIndex];
  if (ch === target[typed.length]) {
    typed += ch;
    speakLetter(ch);
    renderSlots();
    if (typed.length === WORD_LEN) completeSpell(target);
    else hint.poke();
  } else {
    // Gentle, located per-letter feedback: shake the active slot + a soft
    // buzz, keep all correct progress. No full-screen X (too harsh while
    // sounding a word out one letter at a time).
    flashSlotWrong(typed.length);
    audio.playBuzzer();
    session.mutateStats(function(stats) {
      pushUniqueStruggle(stats.spellStruggled, target);
    });
    hint.registerMiss();
  }
}

function completeSpell(target) {
  locked = true;
  hint.stop();
  saveRoundState(SPELL_STATE_KEY, null);
  renderSlots();
  session.mutateStats(function(stats) {
    stats.spellCorrect += 1;
    stats.usedSpell = true;
  });
  // The third letter was just spoken like the first two. Celebrating right away
  // would cancel that letter's speech (the child never hears it), so hold a beat
  // first — the same treatment as Free Play — THEN chime, confetti, and say the
  // whole word.
  resetTimer = window.setTimeout(function() {
    resetTimer = null;
    audio.playChime();
    speakText(target.toLowerCase(), { rate: 0.85, queue: true });
    spawnConfetti();
    resetTimer = window.setTimeout(function() {
      if (!session.endsHere()) startSpellRound();
    }, 2200);
  }, 950);
}

function startSpellRound() {
  if (session.isSessionEnded() || mode !== 'spell') return;
  locked = false;
  typed = '';
  thumbsDown.hide();

  const saved = loadRoundState(SPELL_STATE_KEY);
  if (saved && isValidIndex(saved.targetIndex, WORDS.length)) {
    spellTargetIndex = saved.targetIndex;
  } else {
    let next;
    do {
      next = Math.floor(Math.random() * WORDS.length);
    } while (WORDS.length > 1 && next === spellTargetIndex);
    spellTargetIndex = next;
    saveRoundState(SPELL_STATE_KEY, { targetIndex: spellTargetIndex });
  }

  const target = WORDS[spellTargetIndex];
  spellImg.src = IMG_FOR[target];
  spellImg.alt = '';
  spellPicture.classList.add('is-visible');
  spellPicture.setAttribute('aria-hidden', 'false');
  renderSlots();
  spellHint.textContent = 'Spell the word!';
  // Just say the word — don't spell it out. Each letter is spoken as the child
  // types it (and the ghost letter previews the next one), so spelling it aloud
  // up front would be redundant. Tap the picture to hear the word again.
  speakText(target.toLowerCase(), { rate: 0.85 });
  hint.reset();
}

function enterSpell() {
  typed = '';
  locked = false;
  spellChoices.classList.remove('is-visible');
  spellChoices.setAttribute('aria-hidden', 'true');
  keyboardEl.style.display = '';
  enableAllKeys();
  startSpellRound();
}

function enterFreeplay() {
  typed = '';
  locked = false;
  spellPicture.classList.remove('is-visible');
  spellPicture.setAttribute('aria-hidden', 'true');
  spellChoices.classList.remove('is-visible');
  spellChoices.setAttribute('aria-hidden', 'true');
  keyboardEl.style.display = '';
  spellHint.textContent = FREEPLAY_HINT;
  renderSlots();
  updateKeys();
}

function setMode(next) {
  if (resetTimer != null) {
    clearTimeout(resetTimer);
    resetTimer = null;
  }
  cancelSpeech();
  thumbsDown.hide();
  hint.stop();
  wrongPause.stop();
  spellPicture.classList.remove('is-leaving');
  mode = next;
  keyboardEl.dataset.mode = mode;
  // Only Spell It lets you tap the picture to replay the word + spelling.
  spellPicture.classList.toggle('spell-picture--speakable', mode === 'spell');
  rememberSessionMode(SPELLING_SESSION_KEY, mode);
  modeBtns.forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  session.mutateStats(function(stats) {
    if (mode === 'freeplay') stats.usedFreeplay = true;
    else if (mode === 'quiz') stats.usedQuiz = true;
    else if (mode === 'read') stats.usedRead = true;
    else if (mode === 'spell') stats.usedSpell = true;
  });
  if (mode === 'freeplay') enterFreeplay();
  else if (mode === 'quiz') enterQuiz();
  else if (mode === 'read') enterRead();
  else enterSpell();
}

// Tap the picture (Spell It only) to hear the word again, instead of a reminder
// that repeats on a timer — like Clock's tappable face.
function replaySpellPrompt() {
  if (session.isSessionEnded() || mode !== 'spell' || spellTargetIndex < 0) return;
  speakText(WORDS[spellTargetIndex].toLowerCase(), { rate: 0.85 });
  spellPicture.classList.remove('is-speaking');
  void spellPicture.offsetWidth;
  spellPicture.classList.add('is-speaking');
}
spellPicture.addEventListener('click', replaySpellPrompt);
spellPicture.addEventListener('animationend', function(ev) {
  if (ev.animationName === 'spell-tap-pulse') spellPicture.classList.remove('is-speaking');
});

buildKeyboard();
modeBtns.forEach(function(btn) {
  btn.addEventListener('click', function() {
    if (session.isSessionEnded()) return;
    setMode(btn.dataset.mode);
  });
});

document.addEventListener('keydown', function(event) {
  if (session.isSessionEnded()) return;
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  const k = event.key.toUpperCase();
  if (k.length === 1 && k >= 'A' && k <= 'Z') {
    pressLetter(k);
    event.preventDefault();
  }
});

initGamePage({
  session: session,
  stop: stopGame,
  start: function() { setMode(readSessionMode(SPELLING_SESSION_KEY, 'freeplay')); },
  onResume: function() {
    stopGame();
    setMode(mode);
  }
});
