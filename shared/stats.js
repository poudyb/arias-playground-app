// Build a normalized stats object from whatever was parsed out of
// sessionStorage, validating each field against a fresh `defaults` object:
//   - number default  -> keep parsed value only if it's a number
//   - array default   -> keep a copy of the parsed array, else an empty one
//   - boolean default -> coerce to boolean
//   - anything else    -> keep parsed value if present, else the default
// Unknown keys in `parsed` are preserved. This is the single place that decides
// how a stat field is validated, so adding a field to a create* function below
// is all it takes — there's no parallel per-field list to keep in sync.
function normalizeStatsBySchema(parsed, defaults) {
  if (!parsed || typeof parsed !== 'object') return defaults;
  const out = { ...parsed };
  for (const key in defaults) {
    const def = defaults[key];
    const val = parsed[key];
    if (Array.isArray(def)) {
      out[key] = Array.isArray(val) ? val.slice() : def.slice();
    } else if (typeof def === 'number') {
      out[key] = typeof val === 'number' ? val : def;
    } else if (typeof def === 'boolean') {
      out[key] = !!val;
    } else if (!(key in parsed)) {
      out[key] = def;
    }
  }
  return out;
}

function pushUniqueStruggle(arr, key) {
  if (!arr.includes(key)) arr.push(key);
}

function createLightStats() {
  return { wheel: 0, presets: 0, matched: 0, unassisted: 0 };
}

function createModeStats(freeField) {
  return {
    [freeField]: 0,
    quizCorrect: 0,
    chaseCorrect: 0,
    quizStruggled: [],
    chaseStruggled: [],
    visitedFreeplay: false,
    visitedQuiz: false,
    visitedChase: false
  };
}

function normalizeModeStats(parsed, freeField, legacyFreeFields = []) {
  const defaults = createModeStats(freeField);
  const out = normalizeStatsBySchema(parsed, defaults);
  // Pre-rename builds stored the free-play count under a different field name
  // (e.g. animals -> shapes). Carry it forward if the current field is missing.
  if (out !== defaults && typeof parsed[freeField] !== 'number') {
    for (const field of legacyFreeFields) {
      if (typeof parsed[field] === 'number') {
        out[freeField] = parsed[field];
        break;
      }
    }
  }
  return out;
}

function createShapesStats() {
  return {
    ...createModeStats('freeShapes'),
    sortBoards: 0,
    sortHard: [],
    visitedSort: false,
    huntFinds: 0,
    huntStruggled: [],
    visitedHunt: false
  };
}

function normalizeShapesStats(parsed) {
  const out = normalizeModeStats(parsed, 'freeShapes', ['freeAnimals']);
  return normalizeStatsBySchema(out, createShapesStats());
}

function createSameAsStats() {
  return {
    matchCorrect: 0,
    matchWrong: 0,
    struggled: [],
    usedAnimals: false,
    usedShapes: false
  };
}

function normalizeSameAsStats(parsed) {
  return normalizeStatsBySchema(parsed, createSameAsStats());
}

function createMemoryStats() {
  return {
    matches: 0,
    boards: 0,
    boardsFailed: 0
  };
}

function normalizeMemoryStats(parsed) {
  return normalizeStatsBySchema(parsed, createMemoryStats());
}

function createWalkStats() {
  return {
    freeSteps: 0,
    freeJumps: 0,
    walkFriends: 0,
    walkBoardsMissed: 0,
    friendTaps: 0,
    usedFreeplay: false,
    usedWalk: false
  };
}

function normalizeWalkStats(parsed) {
  return normalizeStatsBySchema(parsed, createWalkStats());
}

function createMazeStats() {
  return {
    mazeFriends: 0,
    mazeBoardsMissed: 0,
    bumps: 0
  };
}

function normalizeMazeStats(parsed) {
  return normalizeStatsBySchema(parsed, createMazeStats());
}

// `mixNew` keeps the names of the colours that went into the paint box for the
// first time, so the summary can say which.
function createPaintStats() {
  return {
    mixes: 0,
    mixNew: [],
    makeCorrect: 0,
    makeStruggled: [],
    usedFreeplay: false,
    usedMake: false
  };
}

function normalizePaintStats(parsed) {
  return normalizeStatsBySchema(parsed, createPaintStats());
}

function createTangramStats() {
  return {
    puzzlesDone: 0,
    puzzlesHard: []
  };
}

function normalizeTangramStats(parsed) {
  return normalizeStatsBySchema(parsed, createTangramStats());
}

function createDotsStats() {
  return {
    numbersDone: 0,
    numbersMixedUp: [],
    lettersDone: 0,
    lettersMixedUp: [],
    usedNumbers: false,
    usedLetters: false
  };
}

function normalizeDotsStats(parsed) {
  return normalizeStatsBySchema(parsed, createDotsStats());
}

function createFishingStats() {
  return {
    freeCaught: 0,
    wishesDone: 0,
    wishesHard: [],
    usedFreeplay: false,
    usedCatch: false
  };
}

function normalizeFishingStats(parsed) {
  return normalizeStatsBySchema(parsed, createFishingStats());
}

function createWritingStats() {
  return {
    lettersDone: 0,
    lettersHard: [],
    wordsWritten: [],
    usedLetters: false,
    usedWords: false
  };
}

function normalizeWritingStats(parsed) {
  return normalizeStatsBySchema(parsed, createWritingStats());
}

function createFriendsStats() {
  return {
    homesFound: 0,
    homesHard: [],
    friendsFed: 0,
    foodHard: [],
    babiesFound: 0,
    babiesHard: [],
    usedHomes: false,
    usedFood: false,
    usedBabies: false
  };
}

function normalizeFriendsStats(parsed) {
  return normalizeStatsBySchema(parsed, createFriendsStats());
}

function createClockStats() {
  return {
    matchSuccesses: 0,
    quizCorrect: 0,
    quizWrong: 0,
    quizStruggled: [],
    nextCorrect: 0,
    nextWrong: 0,
    nextStruggled: [],
    usedWatch: false,
    usedMatch: false,
    usedQuiz: false,
    usedNext: false
  };
}

function normalizeClockStats(parsed) {
  return normalizeStatsBySchema(parsed, createClockStats());
}

function createSpellingStats() {
  return {
    freeWords: 0,
    quizCorrect: 0,
    quizWrong: 0,
    quizStruggled: [],
    spellCorrect: 0,
    spellStruggled: [],
    readCorrect: 0,
    readWrong: 0,
    readStruggled: [],
    usedFreeplay: false,
    usedQuiz: false,
    usedSpell: false,
    usedRead: false
  };
}

function normalizeSpellingStats(parsed) {
  return normalizeStatsBySchema(parsed, createSpellingStats());
}

// `playSums` is every sum she finished in Free Play; `playSeen` keeps the first
// dozen different ones ("3 + 4 = 7") so the summary can show what she tried.
function createCalcStats() {
  return {
    playSums: 0,
    playSeen: [],
    quizCorrect: 0,
    quizCarried: 0,
    quizStruggled: [],
    usedFreeplay: false,
    usedQuiz: false
  };
}

function normalizeCalcStats(parsed) {
  return normalizeStatsBySchema(parsed, createCalcStats());
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeStatsBySchema,
    pushUniqueStruggle,
    createModeStats,
    normalizeModeStats,
    createShapesStats,
    normalizeShapesStats,
    createSameAsStats,
    normalizeSameAsStats,
    createMemoryStats,
    normalizeMemoryStats,
    createWalkStats,
    normalizeWalkStats,
    createMazeStats,
    normalizeMazeStats,
    createPaintStats,
    normalizePaintStats,
    createTangramStats,
    normalizeTangramStats,
    createDotsStats,
    normalizeDotsStats,
    createFishingStats,
    normalizeFishingStats,
    createWritingStats,
    normalizeWritingStats,
    createFriendsStats,
    normalizeFriendsStats,
    createClockStats,
    normalizeClockStats,
    createSpellingStats,
    normalizeSpellingStats,
    createCalcStats,
    normalizeCalcStats
  };
}
