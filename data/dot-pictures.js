// The Connect the Dots pictures, each on a board of 100 by 100. `line` is the
// one closed line she draws, starting at the first dot; shared/dots-logic.js
// decides where the dots go. Everything else appears when the line is closed
// and the picture wakes up (see shared/come-alive.js for parts, bones and acts).

const D_INK = '#37474f';

// A leg that swings from (x, y), reaching `long` down, inside a box.
function dotLeg(x, y, long, half, phase) {
  return { at: [x, y], dir: [0, 1], reach: long, swing: 24, hz: 0.9, phase: phase, box: [x - half, y - 2, x + half, 100] };
}

const DOT_PICTURES = [
  {
    key: 'fish', name: 'fish', act: 'swim', place: 'sea', faces: 1, sound: 'splash', color: '#ff8a65',
    line: 'M91 50 C82 30 58 22 36 41 L12 25 C17 40 17 60 12 75 L36 59 C58 78 82 70 91 50 Z',
    bones: [{ at: [42, 50], dir: [-1, 0], reach: 28, swing: 26, hz: 1.2 }],
    eyes: [{ at: [75, 44], r: 4.6 }],
    behind: [{ d: 'M48 34 C50 18 66 16 72 32 Z', fill: '#ffca28' }, { d: 'M52 66 C54 80 66 80 68 69 Z', fill: '#ffca28' }],
    details: [
      { d: 'M66 34 C60 43 60 57 66 66', line: '#e64a19', w: 1.2 },
      { d: 'M55 32 C48 42 48 58 55 69 M44 37 C39 45 39 55 44 63', line: '#fff3e0', w: 2.6 },
      { d: 'M86 57 C83 62 78 61 75 58', line: D_INK, w: 1.1 },
      { d: 'O70 55 3.4 2.4', fill: '#ffab91' }
    ]
  },
  {
    key: 'whale', name: 'whale', act: 'swim', place: 'sea', faces: 1, sound: 'whale', size: 1.15, color: '#5c9ded',
    line: 'M94 58 C94 36 72 27 52 31 C38 34 30 43 24 46 C21 37 14 31 5 29 C6 38 9 45 15 51 C8 55 4 61 3 68 C12 68 20 64 25 59 C33 77 53 82 72 78 C86 75 94 68 94 58 Z',
    bones: [
      { kind: 'puff', at: [66, 29], on: ['spout'], swing: 0.25, hz: 0.9 },
      { at: [36, 52], dir: [-1, 0], reach: 26, swing: 22, hz: 0.8 }
    ],
    eyes: [{ at: [77, 51], r: 4.4 }],
    details: [
      { d: 'M66 29 C65 18 58 14 53 16 M66 29 C66 20 66 14 66 10 M66 29 C67 18 74 14 79 16', line: '#e1f5fe', w: 2.4, on: 'spout' },
      { d: 'M92 64 C80 62 52 64 36 72 C48 79 60 80 72 77 C84 74 90 70 92 64 Z', fill: '#cfe4fb' },
      { d: 'M91 58 C87 62 82 62 78 60', line: D_INK, w: 1.1 },
      { d: 'O80 57 3 2', fill: '#ff8a80' }
    ]
  },
  {
    key: 'heart', name: 'heart', act: 'dance', place: 'flowers', faces: 1, sound: 'twinkle', color: '#ec407a',
    line: 'M50 30 C62 6 90 10 93 32 C95 52 76 70 50 90 C24 70 5 52 7 32 C10 10 38 6 50 30 Z',
    eyes: [{ at: [38, 42], r: 5 }, { at: [62, 42], r: 5 }],
    details: [
      { d: 'M42 54 C46 60 54 60 58 54', line: D_INK, w: 1.2 },
      { d: 'O28 50 4.4 3 O72 50 4.4 3', fill: '#f8bbd0' },
      { d: 'M18 30 C19 22 25 18 31 19', line: '#f8bbd0', w: 2.4 }
    ]
  },
  {
    key: 'balloon', name: 'hot air balloon', act: 'float', place: 'sky', faces: 1, sound: 'whoosh', size: 1.25, color: '#ef5350',
    line: 'M50 4 C78 4 90 24 86 42 C82 56 66 66 60 74 L60 94 L40 94 L40 74 C34 66 18 56 14 42 C10 24 22 4 50 4 Z',
    eyes: [{ at: [42, 34], r: 4.4 }, { at: [58, 34], r: 4.4 }],
    details: [
      { d: 'M50 5 C38 5 32 24 34 42 C36 56 42 66 45 73 L55 73 C58 66 64 56 66 42 C68 24 62 5 50 5 Z', fill: '#ffd54f' },
      { d: 'M41 79 L59 79 L59 93 L41 93 Z', fill: '#a1662f', line: D_INK, w: 0.9 },
      { d: 'M41 86 L59 86 M47 79 L47 93 M53 79 L53 93', line: '#6d4014', w: 0.6 },
      { d: 'M45 44 C48 49 52 49 55 44', line: D_INK, w: 1.1 },
      { d: 'O37 41 2.8 2 O63 41 2.8 2', fill: '#ff8a80' }
    ]
  },
  {
    key: 'car', name: 'car', act: 'drive', place: 'road', faces: 1, sound: 'horn', color: '#42a5f5',
    line: 'M95 66 C95 56 90 52 80 50 C74 36 66 28 50 28 C36 28 28 36 23 50 C12 51 5 55 5 66 L5 78 L95 78 Z',
    bones: [{ kind: 'spin', at: [25, 78], on: ['back'], hz: 1.1 }, { kind: 'spin', at: [75, 78], on: ['front'], hz: 1.1 }],
    eyes: [{ at: [57, 43], r: 4.2 }, { at: [67, 43], r: 4.2 }],
    details: [
      { d: 'M52 33 C62 33 68 40 72 50 L52 50 Z M47 33 C38 34 34 40 31 50 L47 50 Z', fill: '#e1f5fe', line: D_INK, w: 0.9 },
      { d: 'O90 61 3.4 3.4', fill: '#fff176', line: D_INK, w: 0.8 },
      { d: 'M70 60 C74 65 80 65 84 61', line: D_INK, w: 1.1 },
      { d: 'O25 78 11 11', fill: '#455a64', line: D_INK, w: 0.8 },
      { d: 'O75 78 11 11', fill: '#455a64', line: D_INK, w: 0.8 },
      { d: 'O25 78 5.4 5.4', fill: '#eceff1' },
      { d: 'O75 78 5.4 5.4', fill: '#eceff1' },
      { d: 'M25 69 L25 87 M16 78 L34 78', line: '#90a4ae', w: 0.8, on: 'back' },
      { d: 'M75 69 L75 87 M66 78 L84 78', line: '#90a4ae', w: 0.8, on: 'front' }
    ]
  },
  {
    key: 'duck', name: 'duck', act: 'sail', place: 'water', faces: -1, sound: 'duck', color: '#ffd54f',
    line: 'M30 33 C30 20 43 14 54 19 C64 24 64 36 59 45 C68 51 80 48 93 38 C97 56 88 76 67 81 C46 85 26 79 24 62 C23 54 27 48 33 44 L17 42 C15 37 20 33 30 33 Z',
    bones: [
      { at: [48, 58], on: ['wing'], swing: 14, hz: 1.3 },
      { at: [46, 48], dir: [0, -1], reach: 26, swing: 9, hz: 0.7, box: [10, 0, 68, 48] }
    ],
    eyes: [{ at: [43, 29], r: 4.4 }],
    details: [
      { d: 'M30 34 C21 34 17 37 18 41.5 L33 43 C32 39 31 36 30 34 Z', fill: '#ff9800' },
      { d: 'M20 38.5 L31 39.5', line: '#e65100', w: 0.8 },
      { d: 'O50 37 3.4 2.4', fill: '#ff8a80' },
      { d: 'M44 58 C48 74 72 76 82 56 C70 62 56 52 44 58 Z', fill: '#ffb300', line: D_INK, w: 0.8, on: 'wing' }
    ]
  },
  {
    key: 'octopus', name: 'octopus', act: 'swim', place: 'sea', faces: 1, sound: 'splash', color: '#ab47bc',
    line: 'M50 10 C72 10 82 30 77 48 C77 57 85 63 94 60 C96 70 85 76 75 71 C77 81 85 85 90 91 C79 96 68 89 64 79 C62 88 58 93 50 95 C42 93 38 88 36 79 C32 89 21 96 10 91 C15 85 23 81 25 71 C15 76 4 70 6 60 C15 63 23 57 23 48 C18 30 28 10 50 10 Z',
    bones: [
      { at: [60, 58], dir: [0.5, 0.8], reach: 34, swing: 20, hz: 0.9, box: [56, 50, 100, 100] },
      { at: [40, 58], dir: [-0.5, 0.8], reach: 34, swing: -20, hz: 0.9, box: [0, 50, 44, 100] }
    ],
    eyes: [{ at: [41, 38], r: 5.6 }, { at: [59, 38], r: 5.6 }],
    details: [
      { d: 'M43 51 C47 56 53 56 57 51', line: D_INK, w: 1.2 },
      { d: 'O33 48 3.6 2.6 O67 48 3.6 2.6', fill: '#f48fb1' },
      { d: 'O40 20 3.4 2.4 O52 17 2.4 1.8 O62 22 2.8 2', fill: '#ce93d8' }
    ]
  },
  {
    key: 'turtle', name: 'turtle', act: 'walk', place: 'meadow', faces: 1, sound: 'step', color: '#9ccc65',
    line: 'M80 52 C84 42 97 43 97 55 C97 66 89 71 80 70 L79 84 L66 84 L64 72 L38 72 L36 84 L23 84 L22 72 C15 73 9 71 5 66 C10 66 14 65 17 62 C18 38 34 24 50 24 C66 24 78 36 80 52 Z',
    bones: [dotLeg(72, 71, 12, 8, 0), dotLeg(29, 71, 12, 8, Math.PI), { at: [80, 60], dir: [1, 0], reach: 12, swing: 11, hz: 0.6, box: [80, 38, 100, 72] }],
    eyes: [{ at: [90, 53], r: 3.8 }],
    details: [
      { d: 'M17 66 C17 38 34 25 50 25 C66 25 80 38 81 66 C60 71 38 71 17 66 Z', fill: '#8d6e63', line: D_INK, w: 0.9 },
      { d: 'M42 36 L57 36 L63 48 L56 60 L42 60 L35 48 Z', fill: '#bcaaa4' },
      { d: 'M42 36 L38 28 M57 36 L62 28 M63 48 L77 49 M35 48 L21 49 M42 60 L39 68 M56 60 L60 68', line: '#bcaaa4', w: 1 },
      { d: 'M95 60 C92 64 88 64 86 62', line: D_INK, w: 1 }
    ]
  },
  {
    key: 'butterfly', name: 'butterfly', act: 'flutter', place: 'flowers', faces: 1, sound: 'twinkle', color: '#ff9800',
    line: 'M50 30 C58 9 89 4 94 24 C96 41 77 48 63 51 C80 55 87 72 77 82 C64 91 52 74 50 63 C48 74 36 91 23 82 C13 72 20 55 37 51 C23 48 4 41 6 24 C11 4 42 9 50 30 Z',
    bones: [{ kind: 'flap', at: [50, 50], axis: [1, 0], on: ['body'], fold: 0.62, hz: 1.5 }],
    eyes: [{ at: [47, 27], r: 2.7 }, { at: [53, 27], r: 2.7 }],
    details: [
      { d: 'O76 26 9 9 O24 26 9 9 O68 70 6 6 O32 70 6 6', fill: '#ffe082', on: 'body' },
      { d: 'O76 26 4 4 O24 26 4 4', fill: '#e65100', on: 'body' },
      { d: 'M47 22 C44 10 36 6 31 8 M53 22 C56 10 64 6 69 8', line: D_INK, w: 0.9, on: 'middle' },
      { d: 'O50 52 4.4 24', fill: '#5d4037', line: D_INK, w: 0.7, on: 'middle' },
      { d: 'O50 28 7.4 7.4', fill: '#8d6e63', line: D_INK, w: 0.7, on: 'middle' },
      { d: 'M47.4 31.4 C49 33.4 51 33.4 52.6 31.4', line: D_INK, w: 0.7, on: 'middle' }
    ]
  },
  {
    key: 'rabbit', name: 'rabbit', act: 'hop', place: 'meadow', faces: 1, sound: 'rabbit', color: '#e0c9b8',
    line: 'M50 34 C52 20 56 3 65 4 C73 6 72 24 64 40 C73 46 75 57 68 65 C79 73 81 88 73 95 L27 95 C19 88 21 73 32 65 C25 57 27 46 36 40 C28 24 27 6 35 4 C44 3 48 20 50 34 Z',
    bones: [
      { at: [41, 38], dir: [0, -1], reach: 32, swing: 11, hz: 0.9, box: [20, 0, 49.5, 38] },
      { at: [59, 38], dir: [0, -1], reach: 32, swing: -11, hz: 0.9, box: [50.5, 0, 80, 38] }
    ],
    eyes: [{ at: [42, 50], r: 4.4 }, { at: [58, 50], r: 4.4 }],
    details: [
      { d: 'M36 10 C31 14 34 28 41 36 C44 28 42 12 36 10 Z M64 10 C69 14 66 28 59 36 C56 28 58 12 64 10 Z', fill: '#f8bbd0' },
      { d: 'O50 82 14 12', fill: '#fff8f2' },
      { d: 'M47.5 56 L52.5 56 L50 59 Z', fill: '#e57373' },
      { d: 'M50 59 C48 63 45 62 44 60 M50 59 C52 63 55 62 56 60', line: D_INK, w: 0.9 },
      { d: 'O35 57 3.2 2.2 O65 57 3.2 2.2', fill: '#ff8a80' },
      { d: 'O38 94 8 4 O62 94 8 4', fill: '#fff8f2', line: D_INK, w: 0.8 }
    ]
  },
  {
    key: 'bird', name: 'bird', act: 'fly', place: 'sky', faces: 1, sound: 'tweet', size: 1.1, color: '#29b6f6',
    line: 'M96 41 L85 36 C82 24 67 20 59 29 C51 38 43 44 31 46 L7 38 L14 51 L5 61 L30 60 C40 74 61 76 73 63 C81 54 83 49 85 45 Z',
    bones: [
      { kind: 'flap', at: [50, 50], axis: [0, 1], on: ['wing'], fold: 1.5, hz: 1.05 },
      { at: [34, 53], dir: [-1, 0], reach: 26, swing: 12, hz: 1, box: [0, 20, 34, 80] }
    ],
    eyes: [{ at: [74, 34], r: 4.2 }],
    parts: [{ d: 'M64 50 C56 26 40 10 22 8 C22 28 30 48 44 58 C52 60 60 57 64 50 Z', fill: '#0288d1', on: 'wing', front: true }],
    details: [
      { d: 'M95.5 41 L85.5 36.5 C86 39 86 42 85.5 44.6 Z', fill: '#ffb300' },
      { d: 'M42 64 C50 71 62 71 71 62 C62 64 52 62 42 64 Z', fill: '#e1f5fe' },
      { d: 'O78 43 2.8 2', fill: '#ff8a80' }
    ]
  },
  {
    key: 'rocket', name: 'rocket', act: 'launch', place: 'space', faces: 1, sound: 'whoosh', color: '#eceff1',
    line: 'M50 4 C64 16 71 34 69 56 L86 74 L86 90 L66 80 L58 86 L42 86 L34 80 L14 90 L14 74 L31 56 C29 34 36 16 50 4 Z',
    eyes: [{ at: [45, 41], r: 3.6 }, { at: [55, 41], r: 3.6 }],
    details: [
      { d: 'M50 5 C56 10 61 16 64 24 C54 21 46 21 36 24 C39 16 44 10 50 5 Z', fill: '#ef5350' },
      { d: 'M69 57 L85 74.5 L85 88 L67 79 Z M31 57 L15 74.5 L15 88 L33 79 Z', fill: '#ef5350', line: D_INK, w: 0.7 },
      { d: 'O50 42 12 12', fill: '#81d4fa', line: D_INK, w: 1.3 },
      { d: 'M46 48 C48 51 52 51 54 48', line: D_INK, w: 0.9 },
      { d: 'M33 63 L67 63 L66.6 68 L33.4 68 Z', fill: '#ffca28' }
    ]
  },
  {
    key: 'cat', name: 'cat', act: 'hop', place: 'meadow', faces: 1, sound: 'cat', color: '#ffb74d',
    line: 'M30 10 L42 21 C47 19 53 19 58 21 L70 10 C74 23 75 34 71 42 C68 48 65 51 62 53 C72 62 75 78 73 90 C86 90 88 76 82 67 C77 58 88 51 93 60 C102 77 96 97 77 97 L30 97 C25 84 28 64 38 53 C34 50 30 46 28 40 C25 30 26 22 30 10 Z',
    bones: [{ at: [80, 88], dir: [0.1, -1], reach: 34, swing: 16, hz: 0.7, box: [76, 46, 100, 90] }],
    eyes: [{ at: [41, 34], r: 4.6 }, { at: [59, 34], r: 4.6 }],
    details: [
      { d: 'M31.5 14 L39 21.5 C35 23 32 26 30 30 C29 24 30 19 31.5 14 Z M68.5 14 L61 21.5 C65 23 68 26 70 30 C71 24 70 19 68.5 14 Z', fill: '#f8bbd0' },
      { d: 'O50 78 12 17', fill: '#fff3e0' },
      { d: 'M47.5 40 L52.5 40 L50 43 Z', fill: '#e57373' },
      { d: 'M50 43 C48 47 45 46 44 44 M50 43 C52 47 55 46 56 44', line: D_INK, w: 0.9 },
      { d: 'M36 41 L22 38 M36 44 L22 46 M64 41 L78 38 M64 44 L78 46', line: D_INK, w: 0.6 },
      { d: 'M50 20 L50 27 M45 21 L46 26 M55 21 L54 26', line: '#fb8c00', w: 1.6 },
      { d: 'O40 95 7 3.6 O60 95 7 3.6', fill: '#fff3e0', line: D_INK, w: 0.8 }
    ]
  },
  {
    key: 'elephant', name: 'elephant', act: 'walk', place: 'meadow', faces: 1, sound: 'toot', heavy: true, size: 1.15, color: '#90a4ae',
    line: 'M50 27 C56 15 72 13 81 22 C89 30 89 42 89 52 C89 62 92 68 98 69 C99 76 92 80 86 77 C78 73 77 65 77 57 C75 59 73 60 71 61 L71 90 L58 90 L57 72 L38 72 L37 90 L24 90 L23 67 C15 63 11 57 11 48 C12 30 32 23 50 27 Z',
    bones: [
      dotLeg(64.5, 70, 18, 8, 0), dotLeg(30.5, 70, 18, 8.4, Math.PI),
      { at: [83, 52], dir: [0.1, 1], reach: 24, swing: 22, hz: 0.7, box: [76.5, 50, 100, 82] },
      { at: [66, 32], on: ['ear'], swing: 12, hz: 1.1 }
    ],
    eyes: [{ at: [78, 34], r: 3.8 }],
    behind: [{ d: 'M12 46 C6 49 4 56 5 62 L8 62 C8 56 10 52 14 51 Z', fill: '#78909c' }],
    details: [
      { d: 'M66 25 C54 20 44 32 49 47 C54 58 67 53 69 41 C70 34 69 29 66 25 Z', fill: '#b0bec5', line: D_INK, w: 0.9, on: 'ear' },
      { d: 'M64 31 C56 29 51 37 54 45 C58 51 64 47 65 40 Z', fill: '#f8bbd0', on: 'ear' },
      { d: 'M78 53 C82 57 86 57 89 54', line: '#78909c', w: 0.8 },
      { d: 'O79 44 3 2', fill: '#ff8a80' },
      { d: 'O27 88 1.5 1.3 O31 88 1.5 1.3 O35 88 1.5 1.3 O61 88 1.5 1.3 O65 88 1.5 1.3 O69 88 1.5 1.3', fill: '#eceff1' }
    ]
  },
  {
    key: 'dinosaur', name: 'dinosaur', act: 'walk', place: 'meadow', faces: 1, sound: 'roar', heavy: true, size: 1.2, color: '#66bb6a',
    line: 'M70 44 C72 34 70 24 73 15 C76 4 93 4 97 15 C99 23 93 28 84 28 C84 42 84 60 75 68 L75 89 L63 89 L62 74 L45 74 L43 89 L31 89 L30 70 C20 72 10 68 3 60 C15 61 23 56 31 50 C42 41 58 40 70 44 Z',
    bones: [
      dotLeg(69, 72, 16, 7.4, 0), dotLeg(37, 72, 16, 7.4, Math.PI),
      { at: [77, 48], dir: [0.1, -1], reach: 40, swing: 9, hz: 0.5, box: [69, 0, 100, 48] },
      { at: [31, 60], dir: [-1, 0], reach: 26, swing: 18, hz: 0.6, box: [0, 40, 31, 72] }
    ],
    eyes: [{ at: [85, 14], r: 4 }],
    behind: [{ d: 'M26 54 L25 43 L34 48 L36 36 L45 43 L50 32 L56 42 L63 34 L66 44 L60 52 L36 56 Z', fill: '#ffd54f' }],
    details: [
      { d: 'M95 20 C91 24 86 23 84 21', line: D_INK, w: 1.1 },
      { d: 'O42 56 4 3 O54 52 5 3.6 O64 58 3.4 2.6 O50 64 3 2.2', fill: '#a5d6a7' },
      { d: 'O80 20 2.6 1.8', fill: '#ff8a80' }
    ]
  },
  {
    key: 'star', name: 'star', act: 'dance', place: 'night', faces: 1, sound: 'twinkle', color: '#ffd54f',
    line: 'M50 5 L62 36 L96 38 L70 58 L79 92 L50 73 L21 92 L30 58 L4 38 L38 36 Z',
    eyes: [{ at: [42, 48], r: 4.4 }, { at: [58, 48], r: 4.4 }],
    details: [
      { d: 'M45 57 C48 62 52 62 55 57', line: D_INK, w: 1.1 },
      { d: 'O35 55 3.2 2.2 O65 55 3.2 2.2', fill: '#ff8a80' }
    ]
  },
  {
    key: 'boat', name: 'boat', act: 'sail', place: 'water', faces: 1, sound: 'toot', color: '#fff8e1',
    line: 'M50 4 C68 18 80 38 84 58 L52 58 L52 65 L96 65 C93 80 84 91 71 91 L27 91 C15 89 7 79 5 65 L47 65 L47 58 L18 58 C30 45 42 26 50 4 Z',
    bones: [{ at: [50, 6], on: ['flag'], swing: 14, hz: 1.6 }],
    eyes: [{ at: [62, 75], r: 4 }, { at: [76, 75], r: 4 }],
    behind: [{ d: 'M49 6 L49 -8 L32 -2 L49 3 Z', fill: '#42a5f5', on: 'flag' }],
    details: [
      { d: 'M52 9 C66 21 78 39 82 57 L52 57 Z', fill: '#ef5350' },
      { d: 'M47 17 C40 34 30 48 21 57 L47 57 Z', fill: '#ffd54f' },
      { d: 'M6 66 L95 66 C92 80 83 90 71 90 L27 90 C16 88 8 79 6 66 Z', fill: '#a1662f' },
      { d: 'M7 69 L94 69', line: '#ffe0b2', w: 1.4 },
      { d: 'M65 82 C68 85 71 85 74 82', line: D_INK, w: 1 },
      { d: 'O24 78 4 4 O40 78 4 4', fill: '#ffe082', line: D_INK, w: 0.8 }
    ]
  },
  {
    key: 'train', name: 'train', act: 'drive', place: 'road', faces: 1, sound: 'toot', color: '#66bb6a',
    line: 'M92 60 C91 50 84 45 74 45 L74 24 L60 24 L60 45 L43 45 L43 18 L7 18 L7 78 L96 78 L92 68 Z',
    bones: [
      { kind: 'spin', at: [23, 78], on: ['w1'], hz: 0.9 }, { kind: 'spin', at: [50, 80], on: ['w2'], hz: 1.2 }, { kind: 'spin', at: [73, 80], on: ['w3'], hz: 1.2 },
      { kind: 'puff', at: [67, 24], on: ['steam'], swing: 0.12, hz: 1.4 }
    ],
    eyes: [{ at: [70, 55], r: 3.8 }, { at: [81, 55], r: 3.8 }],
    behind: [{ d: 'M57 24 L55 16 L79 16 L77 24 Z', fill: '#455a64' }],
    details: [
      { d: 'O67 9 7 5 O76 5 5 4 O59 5 5 4', fill: '#ffffff', on: 'steam' },
      { d: 'M4 13 L46 13 L46 20 L4 20 Z', fill: '#ef5350', line: D_INK, w: 0.9 },
      { d: 'M14 27 L36 27 L36 45 L14 45 Z', fill: '#e1f5fe', line: D_INK, w: 0.9 },
      { d: 'M46 47 L46 70 M8 70 L94 70', line: '#2e7d32', w: 1.2 },
      { d: 'M72 63 C75 66 78 66 81 63', line: D_INK, w: 1 },
      { d: 'O23 78 13 13', fill: '#ef5350', line: D_INK, w: 0.9 },
      { d: 'O50 80 10 10', fill: '#ef5350', line: D_INK, w: 0.9 },
      { d: 'O73 80 10 10', fill: '#ef5350', line: D_INK, w: 0.9 },
      { d: 'M23 67 L23 89 M12 78 L34 78', line: '#ffcdd2', w: 1, on: 'w1' },
      { d: 'M50 72 L50 88 M42 80 L58 80', line: '#ffcdd2', w: 1, on: 'w2' },
      { d: 'M73 72 L73 88 M65 80 L81 80', line: '#ffcdd2', w: 1, on: 'w3' }
    ]
  },
  {
    key: 'house', name: 'house', act: 'cozy', place: 'town', faces: 1, sound: 'pop', chimney: [33, 10], color: '#ffe0b2',
    line: 'M50 10 L94 48 L82 48 L82 93 L18 93 L18 48 L6 48 L27 30 L27 12 L38 12 L38 20 Z',
    details: [
      { d: 'M50 11 L92.5 47.5 L7.5 47.5 L28 30 L28 13 L37 13 L37 22 Z', fill: '#d84315' },
      { d: 'M7 47.8 L93 47.8', line: D_INK, w: 1 },
      { d: 'M42 92 L42 72 C42 63 58 63 58 72 L58 92 Z', fill: '#8d5524', line: D_INK, w: 1 },
      { d: 'O54.5 80 1.4 1.4', fill: '#ffd54f' },
      { d: 'M24 56 L37 56 L37 69 L24 69 Z M63 56 L76 56 L76 69 L63 69 Z O50 34 6 6', fill: '#90caf9', lit: '#fff176', line: D_INK, w: 0.9 },
      { d: 'M30.5 56 L30.5 69 M24 62.5 L37 62.5 M69.5 56 L69.5 69 M63 62.5 L76 62.5', line: D_INK, w: 0.6 }
    ]
  },
  {
    key: 'tree', name: 'Christmas tree', act: 'sparkle', place: 'snow', faces: 1, sound: 'twinkle', color: '#43a047',
    line: 'M50 6 L70 32 L62 32 L81 58 L71 58 L92 85 L58 85 L58 96 L42 96 L42 85 L8 85 L29 58 L19 58 L38 32 L30 32 Z',
    bones: [{ at: [50, 90], dir: [0, -1], reach: 84, swing: 7, hz: 0.45 }],
    eyes: [{ at: [42, 66], r: 4 }, { at: [58, 66], r: 4 }],
    details: [
      { d: 'M43 86 L57 86 L57 95 L43 95 Z', fill: '#8d5524' },
      { d: 'M50 -5 L53 3 L62 3.6 L55 9 L57.6 17.6 L50 12.6 L42.4 17.6 L45 9 L38 3.6 L47 3 Z', fill: '#ffecb3', lit: '#ffeb3b', line: D_INK, w: 0.8 },
      { d: 'M45 74 C48 78 52 78 55 74', line: D_INK, w: 1.1 },
      { d: 'M35 30 C45 36 55 36 65 30 M24 56 C40 64 60 64 76 56 M14 83 C38 90 62 90 86 83', line: '#fff59d', w: 0.9 },
      { d: 'O43 24 2.4 2.4 O62 46 2.4 2.4 O28 76 2.4 2.4', fill: '#90a4ae', lit: '#ff5252', blinks: 0 },
      { d: 'O56 28 2.4 2.4 O38 48 2.4 2.4 O74 77 2.4 2.4', fill: '#90a4ae', lit: '#ffeb3b', blinks: 1.4 },
      { d: 'O48 42 2.4 2.4 O31 60 2.4 2.4 O62 80 2.4 2.4', fill: '#90a4ae', lit: '#40c4ff', blinks: 2.8 },
      { d: 'O54 54 2.4 2.4 O70 63 2.4 2.4 O39 81 2.4 2.4', fill: '#90a4ae', lit: '#e040fb', blinks: 4.2 }
    ]
  }
];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DOT_PICTURES };
}
