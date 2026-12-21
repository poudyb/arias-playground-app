// Memory's rules about strategy, kept apart from the page so they can be tested.
//
// Memory used to move her up a board size every time she finished one, however
// she finished it. A board always gets finished in the end — keep turning cards
// and the pairs fall out — so that was no evidence of anything, and she climbed
// while guessing.
//
// A wrong second pick is avoidable if she knew either that card's face
// or where the right one was. Starting on a visible card with no way to
// locate its twin also wastes a pick. Start with a fresh card instead.
// Reopening a remembered face-down card to guess is a milder gamble.
// Slips affect only the next board. She always gets to finish this one.

// The boards she climbs, from all face up to all face down. Early-years advice
// for this game is to begin with two to four pairs face up and add pairs only
// once she finds it easy; Super Simple's guided step between face up and face
// down turns one card over and has the child find its match. So it starts
// face up, then hides one card of each pair (she can see what she is looking
// for), then whole pairs. Each step changes one thing: either the board grows
// with the same share of it face down, or more of it goes face down at the
// same size.
const MEMORY_LADDER = [
  { pairs: 2, hidden: 0 },
  { pairs: 3, hidden: 0 },
  { pairs: 3, hidden: 3 },
  { pairs: 4, hidden: 4 },
  { pairs: 4, hidden: 6 },
  { pairs: 4, hidden: 8 },
  { pairs: 5, hidden: 10 },
  { pairs: 6, hidden: 12 },
  { pairs: 8, hidden: 16 }
];

// How many of pair `pairIndex`'s two cards are dealt face down, when `hidden`
// of the board's cards are. Whole pairs go down only once every pair has one
// card down already.
function memoryHiddenCopies(pairIndex, pairs, hidden) {
  const wholePairs = Math.max(0, hidden - pairs);
  const halfPairs = Math.min(pairs, hidden) - wholePairs;
  if (pairIndex < wholePairs) return 2;
  if (pairIndex < wholePairs + halfPairs) return 1;
  return 0;
}

// How many gambles a board forgives before they start to count.
const MEMORY_GAMBLES_FORGIVEN = 1;

function memoryTwinSeen(cards, first) {
  return cards.some(card => card !== first && !card.matched && card.seen && card.key === first.key);
}

// With just one unknown left, she can locate the twin by elimination.
function memoryBlindStart(cards, first) {
  return !!first.shown && !memoryTwinSeen(cards, first) &&
    cards.filter(card => !card.seen && !card.matched).length > 1;
}

// Only an unseen position can trade faces, and only before the second
// reveal. Leave a natural miss alone. Never change a face she has learned.
function memorySwapCandidate(cards, first, second) {
  if (!first.shown || second.seen || second.key !== first.key) return null;
  const alternatives = cards.filter(card =>
    !card.seen && !card.faceUp && !card.matched && card.key !== first.key);
  return alternatives[Math.floor(Math.random() * alternatives.length)] || null;
}

// Judge before marking either newly revealed card as seen.
function classifyMemoryTurn(first, second, cards = [first, second]) {
  if (first.key === second.key) return 'match';
  if (second.seen || first.shown || memoryTwinSeen(cards, first)) return 'known';
  return first.seen ? 'gamble' : 'honest';
}

// Whether this gamble is one that counts (the board's first is let go).
// `gambles` is the count on the board including this one.
function memoryGambleCounts(gambles) {
  return gambles > MEMORY_GAMBLES_FORGIVEN;
}

// How a finished board went, from its slips:
//
//   clean   - no known slip, no more than the one gamble it forgives, and
//             no hint needed
//   slipped - no known slip, and one gamble past the one forgiven; or a
//             board otherwise clean that she finished once the hint showed
//   failed  - any known slip, or two or more gambles past the one forgiven
//
// A known slip is weighed as two counted gambles: on its own it is enough to
// make the board a failed one. Finishing after the hint pointed the way is no
// evidence she could do it alone, so it can't move her up.
function memoryBoardOutcome(known, gambles, hinted) {
  const strikes = 2 * known + Math.max(0, gambles - MEMORY_GAMBLES_FORGIVEN);
  if (strikes === 0) return hinted ? 'slipped' : 'clean';
  if (strikes === 1) return 'slipped';
  return 'failed';
}

// Where the next board goes, and how many failed boards in a row she's had.
//
//   clean   - one size up. The only way up, so a size is earned by playing it
//             well, not by getting to the end of it.
//   slipped - the same size again.
//   failed  - the same size again, and after two failed boards in a row, one
//             size down. A single bad board is a bad board; two is the size
//             being too big for now.
function nextMemoryLevel(level, outcome, failStreak, levelCount) {
  const top = Math.max(0, levelCount - 1);
  const streak = typeof failStreak === 'number' && failStreak > 0 ? Math.floor(failStreak) : 0;
  if (outcome === 'clean') return { level: Math.min(level + 1, top), failStreak: 0 };
  if (outcome === 'failed') {
    if (streak + 1 >= 2) return { level: Math.max(level - 1, 0), failStreak: 0 };
    return { level: level, failStreak: streak + 1 };
  }
  return { level: level, failStreak: 0 };
}

// The cards the hint pulses, all of them face up for good, so it never gives
// away a face-down card: the lifted card's twin when that twin is face up, or
// when nothing is lifted, both cards of the first pair that is wholly face up.
// `cards` is the board as [{ key, matched, shown }].
function memoryHintIndices(cards, lifted) {
  if (lifted !== -1) {
    return cards.reduce(function(out, card, i) {
      if (i !== lifted && !card.matched && card.shown && card.key === cards[lifted].key) out.push(i);
      return out;
    }, []);
  }
  const shownKeys = {};
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (card.matched || !card.shown) continue;
    if (card.key in shownKeys) return [shownKeys[card.key], i];
    shownKeys[card.key] = i;
  }
  return [];
}

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MEMORY_GAMBLES_FORGIVEN,
    MEMORY_LADDER,
    memoryHiddenCopies,
    memoryBlindStart,
    memorySwapCandidate,
    classifyMemoryTurn,
    memoryGambleCounts,
    memoryBoardOutcome,
    nextMemoryLevel,
    memoryHintIndices
  };
}
