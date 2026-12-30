// How each capital is written: its strokes in the order a teacher shows them,
// each drawn the way the hand goes, on a letter 100 tall and `w` wide.
//
// `face` is where the finished letter gets
// its eyes. The picture is something that starts with the letter: `img` is from
// the spelling pictures, `emoji` stands in where none of those will do. X starts
// nothing she knows, so it is found at the end of a word instead.
const LETTER_STROKES = {
  A: { w: 86, face: [43, 9], word: 'ant', img: 'ant.webp', strokes: [
    { d: 'M43 0 L0 100' }, { d: 'M43 0 L86 100' }, { d: 'M17 64 L69 64' }] },
  B: { w: 59, face: [22, 1], word: 'bee', img: 'bee.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M0 0 L26 0 C58 0 58 48 26 48 L0 48' }, { d: 'M0 48 L30 48 C68 48 68 100 30 100 L0 100' }] },
  C: { w: 78, face: [38, 3], word: 'cat', img: 'cat.webp', strokes: [
    { d: 'M78 20 C66 -6 0 -12 0 50 C0 112 66 106 78 80' }] },
  D: { w: 74, face: [26, 1], word: 'dog', img: 'dog.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M0 0 L26 0 C90 0 90 100 26 100 L0 100' }] },
  E: { w: 56, face: [22, 1], word: 'egg', img: 'egg.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M0 0 L56 0' }, { d: 'M0 50 L50 50' }, { d: 'M0 100 L56 100' }] },
  F: { w: 56, face: [22, 1], word: 'fox', img: 'fox.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M0 0 L56 0' }, { d: 'M0 48 L48 48' }] },
  G: { w: 80, face: [38, 3], word: 'gum', img: 'gum.webp', strokes: [
    { d: 'M78 20 C66 -6 0 -12 0 50 C0 112 80 108 80 58' }, { d: 'M80 58 L46 58' }] },
  H: { w: 70, face: [35, 50], word: 'hat', img: 'hat.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M70 0 L70 100' }, { d: 'M0 50 L70 50' }] },
  I: { w: 48, face: [24, 1], word: 'ice', img: 'ice.webp', strokes: [
    { d: 'M24 0 L24 100' }, { d: 'M0 0 L48 0' }, { d: 'M0 100 L48 100' }] },
  J: { w: 52, face: [52, 12], word: 'jam', img: 'jam.webp', strokes: [
    { d: 'M52 0 L52 66 C52 112 0 112 0 72' }] },
  K: { w: 64, face: [0, 16], word: 'key', img: 'key.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M62 0 L3 54 L64 100' }] },
  L: { w: 56, face: [0, 14], word: 'log', img: 'log.webp', strokes: [
    { d: 'M0 0 L0 100 L56 100' }] },
  M: { w: 94, face: [47, 60], word: 'map', img: 'map.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M0 0 L47 74 L94 0' }, { d: 'M94 0 L94 100' }] },
  N: { w: 74, face: [37, 50], word: 'nut', img: 'nut.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M0 0 L74 100' }, { d: 'M74 100 L74 0' }] },
  O: { w: 84, face: [42, 3], word: 'owl', img: 'owl.webp', strokes: [
    { d: 'M42 0 C-14 0 -14 100 42 100 C98 100 98 0 42 0' }] },
  P: { w: 57, face: [22, 1], word: 'pig', img: 'pig.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M0 0 L28 0 C66 0 66 54 28 54 L0 54' }] },
  Q: { w: 88, face: [42, 3], word: 'quack', emoji: '🦆', strokes: [
    { d: 'M42 0 C-14 0 -14 100 42 100 C98 100 98 0 42 0' }, { d: 'M50 64 L88 102' }] },
  R: { w: 62, face: [22, 1], word: 'rat', img: 'rat.webp', strokes: [
    { d: 'M0 0 L0 100' }, { d: 'M0 0 L28 0 C66 0 66 52 28 52 L0 52' }, { d: 'M26 52 L62 100' }] },
  S: { w: 62, face: [31, 2], word: 'sun', img: 'sun.webp', strokes: [
    { d: 'M60 16 C50 -6 2 -6 2 24 C2 54 62 44 62 75 C62 107 10 107 0 82' }] },
  T: { w: 74, face: [37, 1], word: 'toy', img: 'toy.webp', strokes: [
    { d: 'M37 0 L37 100' }, { d: 'M0 0 L74 0' }] },
  U: { w: 70, face: [35, 97], word: 'umbrella', emoji: '☂️', strokes: [
    { d: 'M0 0 L0 62 C0 113 70 113 70 62 L70 0' }] },
  V: { w: 82, face: [41, 84], word: 'van', img: 'van.webp', strokes: [
    { d: 'M0 0 L41 100 L82 0' }] },
  W: { w: 116, face: [58, 22], word: 'web', img: 'web.webp', strokes: [
    { d: 'M0 0 L29 100 L58 12 L87 100 L116 0' }] },
  X: { w: 76, face: [38, 48], word: 'box', img: 'box.webp', atEnd: true, strokes: [
    { d: 'M0 0 L76 100' }, { d: 'M76 0 L0 100' }] },
  Y: { w: 78, face: [39, 44], word: 'yes', img: 'yes.webp', strokes: [
    { d: 'M0 0 L39 48' }, { d: 'M78 0 L39 48 L39 100' }] },
  Z: { w: 72, face: [36, 1], word: 'zip', img: 'zip.webp', strokes: [
    { d: 'M0 0 L72 0 L0 100 L72 100' }] }
};

// For writing 15, on its day (shared/blue-fifteen.js).
const DIGIT_STROKES = {
  1: { w: 26, face: [22, 1], strokes: [
    { d: 'M0 20 L24 0 L24 100' }] },
  5: { w: 64, face: [32, 1], strokes: [
    { d: 'M8 0 L4 44 C24 30 64 34 64 67 C64 104 18 108 0 86' }, { d: 'M8 0 L58 0' }] }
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
