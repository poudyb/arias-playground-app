// How each capital is written: its strokes in the order a teacher shows them,
// each drawn the way the hand goes, on a letter 100 tall and `w` wide.
//
// `say` is what is said for the stroke. `face` is where the finished letter gets
// its eyes. The picture is something that starts with the letter: `img` is from
// the spelling pictures, `emoji` stands in where none of those will do. X starts
// nothing she knows, so it is found at the end of a word instead.
const LETTER_STROKES = {
  A: { w: 86, face: [43, 9], word: 'ant', img: 'ant.png', strokes: [
    { d: 'M43 0 L0 100', say: 'Slide down' }, { d: 'M43 0 L86 100', say: 'Slide down the other way' }, { d: 'M17 64 L69 64', say: 'Little line across' }] },
  B: { w: 59, face: [22, 1], word: 'bee', img: 'bee.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M0 0 L26 0 C58 0 58 48 26 48 L0 48', say: 'Little curve' }, { d: 'M0 48 L30 48 C68 48 68 100 30 100 L0 100', say: 'Little curve again' }] },
  C: { w: 78, face: [38, 3], word: 'cat', img: 'cat.png', strokes: [
    { d: 'M78 20 C66 -6 0 -12 0 50 C0 112 66 106 78 80', say: 'Big curve' }] },
  D: { w: 74, face: [26, 1], word: 'dog', img: 'dog.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M0 0 L26 0 C90 0 90 100 26 100 L0 100', say: 'Big curve' }] },
  E: { w: 56, face: [22, 1], word: 'egg', img: 'egg.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M0 0 L56 0', say: 'Little line at the top' }, { d: 'M0 50 L50 50', say: 'Little line in the middle' }, { d: 'M0 100 L56 100', say: 'Little line at the bottom' }] },
  F: { w: 56, face: [22, 1], word: 'fox', img: 'fox.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M0 0 L56 0', say: 'Little line at the top' }, { d: 'M0 48 L48 48', say: 'Little line in the middle' }] },
  G: { w: 80, face: [38, 3], word: 'gum', img: 'gum.png', strokes: [
    { d: 'M78 20 C66 -6 0 -12 0 50 C0 112 80 108 80 58', say: 'Big curve, all the way round' }, { d: 'M80 58 L46 58', say: 'Little line in' }] },
  H: { w: 70, face: [35, 50], word: 'hat', img: 'hat.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M70 0 L70 100', say: 'Another big line down' }, { d: 'M0 50 L70 50', say: 'Line across' }] },
  I: { w: 48, face: [24, 1], word: 'ice', img: 'ice.png', strokes: [
    { d: 'M24 0 L24 100', say: 'Big line down' }, { d: 'M0 0 L48 0', say: 'Little line at the top' }, { d: 'M0 100 L48 100', say: 'Little line at the bottom' }] },
  J: { w: 52, face: [52, 12], word: 'jam', img: 'jam.png', strokes: [
    { d: 'M52 0 L52 66 C52 112 0 112 0 72', say: 'Big line down, and hook' }] },
  K: { w: 64, face: [0, 16], word: 'key', img: 'key.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M62 0 L3 54 L64 100', say: 'Slide in, and kick out' }] },
  L: { w: 56, face: [0, 14], word: 'log', img: 'log.png', strokes: [
    { d: 'M0 0 L0 100 L56 100', say: 'Big line down, and across' }] },
  M: { w: 94, face: [47, 60], word: 'map', img: 'map.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M0 0 L47 74 L94 0', say: 'Slide down, slide up' }, { d: 'M94 0 L94 100', say: 'Big line down' }] },
  N: { w: 74, face: [37, 50], word: 'nut', img: 'nut.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M0 0 L74 100', say: 'Slide all the way down' }, { d: 'M74 100 L74 0', say: 'Big line up' }] },
  O: { w: 84, face: [42, 3], word: 'owl', img: 'owl.png', strokes: [
    { d: 'M42 0 C-14 0 -14 100 42 100 C98 100 98 0 42 0', say: 'All the way around' }] },
  P: { w: 57, face: [22, 1], word: 'pig', img: 'pig.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M0 0 L28 0 C66 0 66 54 28 54 L0 54', say: 'Little curve' }] },
  Q: { w: 88, face: [42, 3], word: 'quack', emoji: '🦆', strokes: [
    { d: 'M42 0 C-14 0 -14 100 42 100 C98 100 98 0 42 0', say: 'All the way around' }, { d: 'M50 64 L88 102', say: 'Little line out' }] },
  R: { w: 62, face: [22, 1], word: 'rat', img: 'rat.png', strokes: [
    { d: 'M0 0 L0 100', say: 'Big line down' }, { d: 'M0 0 L28 0 C66 0 66 52 28 52 L0 52', say: 'Little curve' }, { d: 'M26 52 L62 100', say: 'Kick out' }] },
  S: { w: 62, face: [31, 2], word: 'sun', img: 'sun.png', strokes: [
    { d: 'M60 16 C50 -6 2 -6 2 24 C2 54 62 44 62 75 C62 107 10 107 0 82', say: 'Curve one way, then the other way' }] },
  T: { w: 74, face: [37, 1], word: 'toy', img: 'toy.png', strokes: [
    { d: 'M37 0 L37 100', say: 'Big line down' }, { d: 'M0 0 L74 0', say: 'Line across the top' }] },
  U: { w: 70, face: [35, 97], word: 'umbrella', emoji: '☂️', strokes: [
    { d: 'M0 0 L0 62 C0 113 70 113 70 62 L70 0', say: 'Down, around, and up' }] },
  V: { w: 82, face: [41, 84], word: 'van', img: 'van.png', strokes: [
    { d: 'M0 0 L41 100 L82 0', say: 'Slide down, slide up' }] },
  W: { w: 116, face: [58, 22], word: 'web', img: 'web.png', strokes: [
    { d: 'M0 0 L29 100 L58 12 L87 100 L116 0', say: 'Down, up, down, up' }] },
  X: { w: 76, face: [38, 48], word: 'box', img: 'box.png', atEnd: true, strokes: [
    { d: 'M0 0 L76 100', say: 'Slide down' }, { d: 'M76 0 L0 100', say: 'Slide down the other way' }] },
  Y: { w: 78, face: [39, 44], word: 'yes', img: 'yes.png', strokes: [
    { d: 'M0 0 L39 48', say: 'Slide down' }, { d: 'M78 0 L39 48 L39 100', say: 'Slide down, then straight down' }] },
  Z: { w: 72, face: [36, 1], word: 'zip', img: 'zip.png', strokes: [
    { d: 'M0 0 L72 0 L0 100 L72 100', say: 'Across, slide down, across' }] }
};

// For writing 15, on its day (shared/blue-fifteen.js).
const DIGIT_STROKES = {
  1: { w: 26, face: [22, 1], strokes: [
    { d: 'M0 20 L24 0 L24 100', say: 'Little slide up, then a big line down' }] },
  5: { w: 64, face: [32, 1], strokes: [
    { d: 'M8 0 L4 44 C24 30 64 34 64 67 C64 104 18 108 0 86', say: 'Down, then a big curve' }, { d: 'M8 0 L58 0', say: 'Little line at the top' }] }
};
const FIFTEEN_WORDS = [{ word: '15', emoji: '💙' }, { word: 'blue', emoji: '💙' }];

// Words that aren't in the spelling list. The first is hers.
const WRITING_WORDS = [
  { word: 'aria', emoji: '💖', hers: true },
  { word: 'fun', emoji: '🎉' }
];

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LETTER_STROKES, DIGIT_STROKES, FIFTEEN_WORDS, WRITING_WORDS };
}
