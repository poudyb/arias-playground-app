// The tangram pictures. `pieces` builds one by eye, a row per piece:
// [piece, turn, which corner, where that corner goes (x, y), flipped, its color
// once it comes alive]. See shared/tangram-logic.js for the pieces and turns.
// The rest is for shared/come-alive.js; `on` is the row of the piece that a
// bone, an eye or a drawn-on detail belongs to.

const TR = Math.SQRT2;
const TH = Math.SQRT2 / 2;
const T_INK = '#37474f';

const TANGRAM_FIGURES = [
  {
    key: 'fish', name: 'fish', act: 'swim', place: 'sea', faces: 1, sound: 'splash',
    pieces: [['L', 7, 0, -TR, 0, 0, '#ff8a65'], ['L', 3, 0, TR, 0, 0, '#ff8a65'], ['M', 3, 0, -TR, 0, 0, '#ffca28']],
    bones: [{ at: [-TR, 0], on: [2], swing: 26, hz: 1.2 }],
    eyes: [{ at: [0.72, -0.28], r: 0.2, on: 1 }],
    details: [
      { d: 'M.2 -.75 Q-.15 0 .2 .75', line: '#e64a19', w: 1.2, on: 1 },
      { d: 'M-.25 -.7 Q-.6 0 -.25 .7', line: '#fff3e0', w: 2.6, on: 0 },
      { d: 'M1.12 .22 Q.9 .42 .66 .3', line: T_INK, w: 1.1, on: 1 }
    ]
  },
  {
    key: 'boat', name: 'boat', act: 'sail', place: 'water', faces: 1, sound: 'toot',
    pieces: [['L', 6, 0, 0, 0, 0, '#fff8e1'], ['S', 2, 0, 0, 0, 0, '#a1662f'], ['Q', 0, 0, 0, 0, 0, '#a1662f'], ['S', 0, 0, 1, 0, 0, '#a1662f']],
    bones: [{ at: [0, -2.2], on: ['flag'], swing: 14, hz: 1.6 }, { at: [0, 0], on: [0, 'flag'], swing: 3, hz: 0.5 }],
    eyes: [{ at: [0.22, 0.4], r: 0.13, on: 2 }, { at: [0.72, 0.4], r: 0.13, on: 2 }],
    details: [
      { d: 'M0 -2 L0 -2.5 L-.62 -2.28 L0 -2.08 Z', fill: '#ef5350', line: T_INK, w: 0.8, on: 'flag' },
      { d: 'M.02 -1.3 L.68 -1.3 L.98 -1 L.02 -1 Z M.02 -.62 L1.36 -.62 L1.66 -.32 L.02 -.32 Z', fill: '#ef5350', on: 0 },
      { d: 'M.33 .66 Q.47 .8 .61 .66', line: T_INK, w: 1.1, on: 2 }
    ]
  },
  {
    key: 'butterfly', name: 'butterfly', act: 'flutter', place: 'flowers', faces: 1, sound: 'twinkle',
    pieces: [['L', 3, 0, -0.14, 0, 0, '#ab47bc'], ['L', 7, 0, 0.14, 0, 0, '#ab47bc'], ['S', 4, 0, -0.14, 1.1, 0, '#f06292'], ['S', 6, 0, 0.14, 1.1, 0, '#f06292']],
    bones: [{ kind: 'flap', at: [0, 0], axis: [1, 0], on: [0, 1, 2, 3], fold: 0.62, hz: 1.5 }],
    eyes: [{ at: [-0.11, -0.92], r: 0.11, on: 'body' }, { at: [0.13, -0.92], r: 0.11, on: 'body' }],
    details: [
      { d: 'O-1.02 -.05 .28 .4 O-.6 .82 .15 .15', fill: '#ffe082', on: 0 },
      { d: 'O1.02 -.05 .28 .4 O.6 .82 .15 .15', fill: '#ffe082', on: 1 },
      { d: 'M-.08 -1.1 Q-.2 -1.55 -.58 -1.6 M.08 -1.1 Q.2 -1.55 .58 -1.6', line: T_INK, w: 1.2, on: 'body' },
      { d: 'O-.6 -1.62 .07 .07 O.6 -1.62 .07 .07', fill: '#ffca28', on: 'body' },
      { d: 'O0 .25 .17 1', fill: '#6d4c41', line: T_INK, w: 0.9, on: 'body' },
      { d: 'O0 -.92 .3 .3', fill: '#8d6e63', line: T_INK, w: 0.9, on: 'body' },
      { d: 'M-.1 -.76 Q0 -.68 .1 -.76', line: T_INK, w: 0.8, on: 'body' }
    ]
  },
  {
    key: 'duck', name: 'duck', act: 'sail', place: 'water', faces: -1, sound: 'duck', sink: -0.02,
    pieces: [['Q', 0, 0, 0, -1, 0, '#ffd54f'], ['S', 4, 0, 0, 0, 0, '#ff9800'], ['M', 0, 0, 0, 0, 0, '#ffd54f'],
      ['L', 1, 0, TR, 0, 0, '#ffca28'], ['L', 5, 0, 2 * TR, TR, 0, '#ffca28'], ['S', 4, 0, 3 * TR, 0, 0, '#ffb300']],
    bones: [
      { at: [1.4, 0.4], on: ['wing'], swing: 11, hz: 1.3 },
      { at: [0.5, 0], on: [0, 1], swing: 7, hz: 0.7 },
      { at: [3.4, 0.2], on: [5], swing: 10, hz: 1.4 }
    ],
    eyes: [{ at: [0.4, -0.62], r: 0.19, on: 0 }],
    details: [
      { d: 'M1.3 .28 C1.6 1.2 2.8 1.25 3.4 .3 C2.8 .52 2 .06 1.3 .28 Z', fill: '#ffb300', line: T_INK, w: 0.8, on: 'wing' },
      { d: 'O.62 -.26 .15 .1', fill: '#ff8a80', on: 0 },
      { d: 'M-.86 -.06 L-.1 -.3', line: '#e65100', w: 0.8, on: 1 }
    ]
  },
  {
    key: 'house', name: 'house', act: 'cozy', place: 'town', faces: 1, sound: 'pop', chimney: [0.62, -0.3],
    pieces: [['M', 1, 0, 0, 0, 0, '#d84315'], ['L', 0, 0, -1, 1, 0, '#ffe0b2'], ['L', 4, 0, 1, 3, 0, '#ffe0b2']],
    details: [
      { d: 'M.44 .42 L.44 -.28 L.8 -.28 L.8 .78 Z', fill: '#8d6e63', line: T_INK, w: 0.9 },
      { d: 'M-.24 2.98 L-.24 2.2 Q0 1.92 .24 2.2 L.24 2.98 Z', fill: '#8d5524', line: T_INK, w: 0.9 },
      { d: 'O.13 2.55 .04 .04', fill: '#ffd54f' },
      { d: 'M-.8 1.35 L-.34 1.35 L-.34 1.81 L-.8 1.81 Z M.34 1.35 L.8 1.35 L.8 1.81 L.34 1.81 Z', fill: '#90caf9', lit: '#fff176', line: T_INK, w: 0.9 },
      { d: 'M-.57 1.35 L-.57 1.81 M-.8 1.58 L-.34 1.58 M.57 1.35 L.57 1.81 M.34 1.58 L.8 1.58', line: T_INK, w: 0.6 }
    ]
  },
  {
    key: 'fox', name: 'fox', act: 'hop', place: 'meadow', faces: 1, sound: 'yip',
    pieces: [['S', 1, 0, -TH, -TH, 0, '#f4702a'], ['S', 1, 0, TH, -TH, 0, '#f4702a'], ['L', 5, 0, 0, TR, 0, '#ff8a3d']],
    bones: [{ at: [-0.7, 0], on: [0], swing: 9, hz: 1.1 }, { at: [0.7, 0], on: [1], swing: -9, hz: 1.1 }],
    eyes: [{ at: [-0.44, 0.42], r: 0.19, on: 2 }, { at: [0.44, 0.42], r: 0.19, on: 2 }],
    details: [
      { d: 'M-.71 -.5 L-.38 -.13 L-1.04 -.13 Z M.71 -.5 L1.04 -.13 L.38 -.13 Z', fill: '#5d4037', on: 0 },
      { d: 'M-1.36 .05 C-.9 .1 -.72 .72 -.3 .78 C-.1 .8 0 .7 0 .7 L0 1.4 Z M1.36 .05 C.9 .1 .72 .72 .3 .78 C.1 .8 0 .7 0 .7 L0 1.4 Z', fill: '#fff3e0', on: 2 },
      { d: 'O0 1.16 .2 .15', fill: '#37474f', on: 2 }
    ]
  },
  {
    key: 'truck', name: 'truck', act: 'drive', place: 'road', faces: 1, sound: 'horn',
    pieces: [['L', 0, 0, -2, 0, 0, '#ffca28'], ['L', 4, 0, 0, 2, 0, '#ffca28'], ['Q', 0, 0, 0, 1, 0, '#ef5350'], ['S', 6, 0, 1, 2, 0, '#e53935']],
    bones: [{ kind: 'spin', at: [-1.35, 2.05], on: ['back'], swing: 1, hz: 0.6 }, { kind: 'spin', at: [0.95, 2.05], on: ['front'], swing: 1, hz: 0.6 }],
    eyes: [{ at: [0.34, 1.32], r: 0.17 }, { at: [0.72, 1.32], r: 0.17 }],
    details: [
      { d: 'M-1.7 .6 L-.3 .6 M-1.7 1 L-.3 1', line: '#f9a825', w: 2.2 },
      { d: 'M.36 1.58 Q.52 1.7 .68 1.58', line: T_INK, w: 1 },
      { d: 'O-1.35 2.05 .46 .46', fill: '#37474f', on: 'back' },
      { d: 'O-1.35 2.05 .2 .2', fill: '#eceff1', on: 'back' },
      { d: 'M-1.35 1.72 L-1.35 2.38 M-1.68 2.05 L-1.02 2.05', line: '#90a4ae', w: 1, on: 'back' },
      { d: 'O.95 2.05 .46 .46', fill: '#37474f', on: 'front' },
      { d: 'O.95 2.05 .2 .2', fill: '#eceff1', on: 'front' },
      { d: 'M.95 1.72 L.95 2.38 M.62 2.05 L1.28 2.05', line: '#90a4ae', w: 1, on: 'front' }
    ]
  },
  {
    key: 'train', name: 'train', act: 'drive', place: 'road', faces: 1, sound: 'toot',
    pieces: [['L', 0, 0, -2, 0, 0, '#ef5350'], ['L', 4, 0, 0, 2, 0, '#ef5350'], ['Q', 0, 0, 0, 1, 0, '#42a5f5'],
      ['S', 0, 0, 1, 1, 0, '#1e88e5'], ['S', 4, 0, 2, 2, 0, '#1e88e5'], ['M', 5, 0, 1.2, 1, 0, '#ffca28']],
    bones: [
      { kind: 'spin', at: [-1.2, 2.05], on: ['big'], swing: 1, hz: 0.5 },
      { kind: 'spin', at: [0.35, 2.2], on: ['mid'], swing: 1, hz: 0.8 },
      { kind: 'spin', at: [1.35, 2.2], on: ['small'], swing: 1, hz: 0.8 },
      { kind: 'puff', at: [1.2, 1], on: [5], swing: 0.06, hz: 2 }
    ],
    eyes: [{ at: [-1.32, 0.72], r: 0.2 }, { at: [-0.72, 0.72], r: 0.2 }],
    details: [
      { d: 'M-2.2 -.22 L.2 -.22 L.2 .06 L-2.2 .06 Z', fill: '#37474f' },
      { d: 'M-1.2 1.1 Q-1.02 1.26 -.84 1.1', line: T_INK, w: 1.1 },
      { d: 'M2 1.5 L2.5 2.1 L2 2.1 Z', fill: '#37474f' },
      { d: 'O-1.2 2.05 .55 .55', fill: '#37474f', on: 'big' },
      { d: 'O-1.2 2.05 .22 .22', fill: '#ffca28', on: 'big' },
      { d: 'M-1.2 1.62 L-1.2 2.48 M-1.63 2.05 L-.77 2.05', line: '#90a4ae', w: 0.9, on: 'big' },
      { d: 'O.35 2.2 .4 .4', fill: '#37474f', on: 'mid' },
      { d: 'O.35 2.2 .16 .16', fill: '#ffca28', on: 'mid' },
      { d: 'M.35 1.9 L.35 2.5 M.05 2.2 L.65 2.2', line: '#90a4ae', w: 0.9, on: 'mid' },
      { d: 'O1.35 2.2 .4 .4', fill: '#37474f', on: 'small' },
      { d: 'O1.35 2.2 .16 .16', fill: '#ffca28', on: 'small' },
      { d: 'M1.35 1.9 L1.35 2.5 M1.05 2.2 L1.65 2.2', line: '#90a4ae', w: 0.9, on: 'small' }
    ]
  },
  {
    key: 'robot', name: 'robot', act: 'dance', place: 'meadow', faces: 1, sound: 'squeak',
    pieces: [['Q', 0, 0, -0.5, -1, 0, '#4dd0e1'], ['L', 0, 0, -1, 0, 0, '#78909c'], ['L', 4, 0, 1, 2, 0, '#78909c'], ['S', 1, 0, -TH, 2, 0, '#ff8a65'], ['S', 1, 0, TH, 2, 0, '#ff8a65']],
    bones: [
      { at: [-1, 0.4], on: ['left'], swing: 24, hz: 0.9 },
      { at: [1, 0.4], on: ['right'], swing: 24, hz: 0.9 },
      { at: [0, 0], on: [0, 'top'], swing: 7, hz: 0.9 }
    ],
    eyes: [{ at: [-0.21, -0.6], r: 0.17, on: 0 }, { at: [0.21, -0.6], r: 0.17, on: 0 }],
    details: [
      { d: 'M0 -1 L0 -1.35', line: T_INK, w: 1.4, on: 'top' },
      { d: 'O0 -1.45 .14 .14', fill: '#ef5350', line: T_INK, w: 0.7, on: 'top' },
      { d: 'M-.2 -.26 L.2 -.26', line: T_INK, w: 1.3, on: 0 },
      { d: 'M-1 .4 Q-1.55 .5 -1.55 1.1', line: '#546e7a', w: 3.4, on: 'left' },
      { d: 'O-1.55 1.2 .2 .2', fill: '#ff8a65', line: T_INK, w: 0.7, on: 'left' },
      { d: 'M1 .4 Q1.55 .5 1.55 1.1', line: '#546e7a', w: 3.4, on: 'right' },
      { d: 'O1.55 1.2 .2 .2', fill: '#ff8a65', line: T_INK, w: 0.7, on: 'right' },
      { d: 'M-.6 .4 L.6 .4 L.6 1.5 L-.6 1.5 Z', fill: '#cfd8dc', line: T_INK, w: 0.8 },
      { d: 'O-.3 .75 .15 .15', fill: '#ef5350' },
      { d: 'O.3 .75 .15 .15', fill: '#ffca28' },
      { d: 'M-.35 1.2 L.35 1.2', line: '#66bb6a', w: 2.4 }
    ]
  },
  {
    key: 'rocket', name: 'rocket', act: 'launch', place: 'space', faces: 1, sound: 'whoosh',
    pieces: [['M', 1, 0, 0, 0, 0, '#ef5350'], ['L', 0, 0, -1, 1, 0, '#eceff1'], ['L', 4, 0, 1, 3, 0, '#eceff1'], ['S', 4, 0, -1, 3, 0, '#42a5f5'], ['S', 6, 0, 1, 3, 0, '#42a5f5']],
    eyes: [{ at: [-0.19, 1.68], r: 0.15 }, { at: [0.19, 1.68], r: 0.15 }],
    details: [
      { d: 'O0 1.75 .52 .52', fill: '#81d4fa', line: T_INK, w: 1.3 },
      { d: 'M-.15 1.98 Q0 2.12 .15 1.98', line: T_INK, w: 0.9 },
      { d: 'M-.98 2.55 L.98 2.55 L.98 2.75 L-.98 2.75 Z', fill: '#ef5350' }
    ]
  },
  {
    key: 'whale', name: 'whale', act: 'swim', place: 'sea', faces: 1, sound: 'whale', heavy: true, size: 1.1,
    pieces: [['L', 0, 0, 0, 0, 0, '#5c9ded'], ['L', 4, 0, 2, 2, 0, '#5c9ded'], ['M', 7, 0, -1, 1, 0, '#5c9ded'], ['S', 4, 0, -1, 1, 0, '#3f7fd0'], ['S', 2, 0, -1, 1, 0, '#3f7fd0']],
    bones: [
      { kind: 'puff', at: [1, 0], on: ['spout'], swing: 0.3, hz: 0.9 },
      { at: [-1, 1], on: [3, 4], swing: 22, hz: 0.8, phase: -0.8 },
      { at: [0, 1], on: [2, 3, 4], swing: 4, hz: 0.8 }
    ],
    eyes: [{ at: [1.34, 0.82], r: 0.18, on: 1 }],
    details: [
      { d: 'M1 -.02 Q.95 -.5 .52 -.52 M1 -.02 Q1 -.4 1 -.72 M1 -.02 Q1.05 -.5 1.48 -.52', line: '#e1f5fe', w: 2.6, on: 'spout' },
      { d: 'M.06 1.96 L1.96 1.96 L1.96 1.42 Q1 1.32 .06 1.96 Z', fill: '#cfe4fb', on: 1 },
      { d: 'M1.96 1.2 Q1.6 1.38 1.22 1.2', line: T_INK, w: 1.1, on: 1 },
      { d: 'O1.5 1.12 .13 .08', fill: '#ff8a80', on: 1 }
    ]
  },
  {
    key: 'tree', name: 'Christmas tree', act: 'sparkle', place: 'snow', faces: 1, sound: 'twinkle',
    pieces: [['S', 1, 0, 0, 0, 0, '#81c784'], ['M', 1, 0, 0, TH, 0, '#4caf50'], ['L', 1, 0, 0, TH + 1, 0, '#2e8b3a'], ['Q', 0, 0, -0.5, TH + 1 + TR, 0, '#8d5524']],
    bones: [{ at: [0, 3.12], on: [0, 1, 2, 'angel'], dir: [0, -1], reach: 3.1, swing: 7, hz: 0.45 }],
    eyes: [{ at: [-0.32, 2.42], r: 0.17, on: 2 }, { at: [0.32, 2.42], r: 0.17, on: 2 }],
    details: [
      { d: 'M-.32 .69 L.32 .69 L.32 1.03 L-.32 1.03 Z', fill: '#4caf50', on: 1, joins: true },
      { d: 'M-.5 1.69 L.5 1.69 L.5 2.21 L-.5 2.21 Z', fill: '#2e8b3a', on: 2, joins: true },
      { d: 'M-.18 2.68 Q0 2.84 .18 2.68', line: T_INK, w: 1.1, on: 2 },
      { d: 'O-.55 1.48 .11 .11 O.86 2.8 .11 .11 O.05 .5 .1 .1', fill: '#ff8a80', lit: '#ff5252', blinks: 0, on: 2 },
      { d: 'O.52 1.5 .11 .11 O-.86 2.8 .11 .11', fill: '#ffe082', lit: '#ffeb3b', blinks: 1.4, on: 2 },
      { d: 'O-.05 1.28 .11 .11 O0 2.98 .11 .11', fill: '#90caf9', lit: '#40c4ff', blinks: 2.8, on: 2 },
      { d: 'M-.06 -.5 C-.3 -.86 -.66 -.72 -.56 -.36 C-.48 -.16 -.22 -.2 -.06 -.34 Z M.06 -.5 C.3 -.86 .66 -.72 .56 -.36 C.48 -.16 .22 -.2 .06 -.34 Z', fill: '#e3f2fd', line: T_INK, w: 0.6, on: 'angel' },
      { d: 'M0 -.62 L.27 .06 Q0 .14 -.27 .06 Z', fill: '#ffffff', line: T_INK, w: 0.6, on: 'angel' },
      { d: 'O0 -.66 .15 .15', fill: '#ffd9b3', line: T_INK, w: 0.6, on: 'angel' },
      { d: 'O0 -.92 .17 .05', line: '#ffb300', w: 0.9, on: 'angel' }
    ]
  },
  {
    key: 'sailboat', name: 'boat', act: 'sail', place: 'water', faces: 1, sound: 'toot',
    pieces: [['L', 3, 0, 1 - TH + TR, -TR, 0, '#ef5350'], ['L', 1, 0, 1 - TH + TR, -TR, 0, '#fff8e1'], ['M', 4, 0, 1 - TH, 0, 0, '#ffd54f'],
      ['S', 2, 0, 0, 0, 0, '#a1662f'], ['Q', 0, 0, 0, 0, 0, '#a1662f'], ['S', 0, 0, 1, 0, 0, '#a1662f'], ['P', 0, 0, 3, 0, 1, '#a1662f']],
    bones: [{ at: [0.3, -3], on: ['flag'], swing: 14, hz: 1.6 }, { at: [0.3, 0], on: [0, 1, 2, 'flag'], swing: 2.5, hz: 0.5 }],
    eyes: [{ at: [1.5, 0.4], r: 0.15, on: 6 }, { at: [2.05, 0.4], r: 0.15, on: 6 }],
    details: [
      { d: 'M.29 -2.83 L.29 -3.4 L-.4 -3.14 L.29 -2.92 Z', fill: '#42a5f5', line: T_INK, w: 0.8, on: 'flag' },
      { d: 'M1.63 .66 Q1.78 .8 1.93 .66', line: T_INK, w: 1.1, on: 6 },
      { d: 'O-.12 .38 .13 .13 O.5 .38 .13 .13', fill: '#ffe082', line: T_INK, w: 0.7, on: 4 }
    ]
  },
  {
    key: 'bighouse', name: 'house', act: 'cozy', place: 'town', faces: 1, sound: 'pop', chimney: [-0.5, -1.05],
    pieces: [['L', 0, 0, -1.5, 1, 0, '#ffe0b2'], ['L', 4, 0, 0.5, 3, 0, '#ffe0b2'], ['P', 0, 0, 0, 0, 1, '#d84315'], ['M', 1, 0, 0, 0, 0, '#d84315'],
      ['Q', 0, 0, -1, -1, 0, '#a1887f'], ['S', 1, 0, -2.6, 3 - TH, 0, '#66bb6a'], ['S', 1, 0, 1.6, 3 - TH, 0, '#66bb6a']],
    bones: [{ kind: 'puff', at: [-2.6, 3], on: [5], swing: 0.07, hz: 0.6 }, { kind: 'puff', at: [1.6, 3], on: [6], swing: 0.07, hz: 0.6, phase: 2 }],
    details: [
      { d: 'M-.78 2.98 L-.78 2.2 Q-.5 1.9 -.22 2.2 L-.22 2.98 Z', fill: '#8d5524', line: T_INK, w: 0.9 },
      { d: 'O-.34 2.55 .045 .045', fill: '#ffd54f' },
      { d: 'M-1.32 1.3 L-.86 1.3 L-.86 1.76 L-1.32 1.76 Z M-.14 1.3 L.32 1.3 L.32 1.76 L-.14 1.76 Z', fill: '#90caf9', lit: '#fff176', line: T_INK, w: 0.9 },
      { d: 'M-1.09 1.3 L-1.09 1.76 M-1.32 1.53 L-.86 1.53 M.09 1.3 L.09 1.76 M-.14 1.53 L.32 1.53', line: T_INK, w: 0.6 },
      { d: 'O-.5 .5 .24 .24', fill: '#90caf9', lit: '#fff176', line: T_INK, w: 0.9 }
    ]
  },
  {
    key: 'bigrocket', name: 'rocket', act: 'launch', place: 'space', faces: 1, sound: 'whoosh', size: 1.1,
    pieces: [['M', 1, 0, 0, 0, 0, '#ef5350'], ['L', 0, 0, -1, 1, 0, '#eceff1'], ['L', 4, 0, 1, 3, 0, '#eceff1'], ['S', 4, 0, -1, 3, 0, '#7e57c2'], ['S', 6, 0, 1, 3, 0, '#7e57c2'],
      ['Q', 0, 0, -0.5, 3, 0, '#78909c'], ['P', 0, 0, -0.5, 4, 0, '#ffb300']],
    bones: [{ kind: 'puff', at: [0, 4], on: [6], swing: 0.35, hz: 3 }, { at: [0, 4], on: [6], swing: 16, hz: 2.2 }],
    eyes: [{ at: [-0.19, 1.68], r: 0.15 }, { at: [0.19, 1.68], r: 0.15 }],
    details: [
      { d: 'O0 1.75 .52 .52', fill: '#81d4fa', line: T_INK, w: 1.3 },
      { d: 'M-.15 1.98 Q0 2.12 .15 1.98', line: T_INK, w: 0.9 },
      { d: 'M-.98 2.55 L.98 2.55 L.98 2.75 L-.98 2.75 Z', fill: '#ef5350' }
    ]
  },
  {
    key: 'cat', name: 'cat', act: 'hop', place: 'meadow', faces: -1, sound: 'cat',
    pieces: [['Q', 1, 2, 0, 0, 0, '#ffb74d'], ['S', 3, 0, 0, -TR, 0, '#ffb74d'], ['S', 7, 0, 0, -TR, 0, '#ffb74d'], ['M', 7, 0, -1, 1, 0, '#fff3e0'],
      ['L', 3, 0, TR, TR, 0, '#ffb74d'], ['L', 1, 0, TR, TR, 0, '#ffb74d'], ['P', 1, 3, 3 * TH, 3 * TH, 0, '#fb8c00']],
    bones: [{ at: [2.47, 2.4], on: [6], swing: 22, hz: 0.8 }, { at: [0, 0], on: [0, 1, 2], swing: 7, hz: 0.5 }],
    eyes: [{ at: [-0.27, -0.84], r: 0.17, on: 0 }, { at: [0.27, -0.84], r: 0.17, on: 0 }],
    details: [
      { d: 'M-.6 -1.72 L-.6 -1.06 L-.28 -1.38 Z', fill: '#f8bbd0', on: 1 },
      { d: 'M.6 -1.72 L.6 -1.06 L.28 -1.38 Z', fill: '#f8bbd0', on: 2 },
      { d: 'M-.08 -.58 L.08 -.58 L0 -.48 Z', fill: '#e57373', line: T_INK, w: 0.5, on: 0 },
      { d: 'M0 -.48 Q-.08 -.36 -.18 -.42 M0 -.48 Q.08 -.36 .18 -.42', line: T_INK, w: 0.8, on: 0 },
      { d: 'M-.42 -.55 L-1 -.68 M-.42 -.48 L-1 -.44 M.42 -.55 L1 -.68 M.42 -.48 L1 -.44', line: T_INK, w: 0.6, on: 0 },
      { d: 'M.55 .62 L.35 1.02 M.98 1.05 L.78 1.45 M1.42 1.5 L1.22 1.9', line: '#fb8c00', w: 2.4, on: 4 },
      { d: 'M.2 2.8 Q.25 2.45 .62 2.45 Q.95 2.5 .95 2.8', line: T_INK, w: 0.9, on: 5 }
    ]
  },
  {
    key: 'swan', name: 'swan', act: 'sail', place: 'water', faces: -1, sound: 'splash', sink: -0.02,
    pieces: [['M', 0, 0, 0, 0, 0, '#ffffff'], ['L', 1, 0, TR, 0, 0, '#ffffff'], ['L', 5, 0, 2 * TR, TR, 0, '#ffffff'], ['P', 1, 0, -TH, -TH, 0, '#ffffff'],
      ['Q', 1, 0, 0, -TR, 0, '#ffffff'], ['S', 5, 0, -TH, -TH, 0, '#ff9800'], ['S', 4, 0, 3 * TR, 0, 0, '#ffffff']],
    bones: [
      { at: [3.3, 0.3], on: [6], swing: 9, hz: 1.4 },
      { at: [1.6, 0.4], on: ['wing'], swing: 9, hz: 0.9 },
      { at: [0, -0.5], on: [4, 5], swing: 8, hz: 0.45 }
    ],
    eyes: [{ at: [-0.05, -0.98], r: 0.16, on: 4 }],
    details: [
      { d: 'M1.3 .28 C1.6 1.2 3 1.3 3.7 .25 C3.1 .5 2.1 .05 1.3 .28 Z', fill: '#e3f2fd', line: '#90a4ae', w: 0.9, on: 'wing' },
      { d: 'M1.9 .75 Q2.4 .98 2.95 .68', line: '#90a4ae', w: 0.8, on: 'wing' },
      { d: 'M-.95 -1.2 L-.42 -1.1', line: '#e65100', w: 0.8, on: 5 }
    ]
  },
  {
    key: 'rabbit', name: 'rabbit', act: 'hop', place: 'meadow', faces: -1, sound: 'rabbit',
    pieces: [['L', 0, 0, 0, 0, 0, '#d7bfae'], ['L', 4, 0, 2, 2, 0, '#d7bfae'], ['M', 3, 0, 3, 1, 0, '#d7bfae'], ['S', 4, 0, 3, 2, 0, '#ffffff'],
      ['Q', 0, 0, -0.5, -1, 0, '#d7bfae'], ['P', 0, 0, 1.5, -2, 1, '#d7bfae'], ['S', 6, 0, 0.5, 0, 0, '#d7bfae']],
    bones: [{ at: [0, -1], on: [5], swing: 9, hz: 0.9 }, { kind: 'puff', at: [2.7, 1.7], on: [3], swing: 0.1, hz: 1.6 }],
    eyes: [{ at: [-0.12, -0.62], r: 0.19, on: 4 }],
    details: [
      { d: 'M0 -1.02 L.98 -1.98', line: T_INK, w: 1, on: 5 },
      { d: 'M-.1 -1.1 L.6 -1.82 M.44 -1.1 L1.14 -1.82', line: '#f8bbd0', w: 2.6, on: 5 },
      { d: 'O-.5 -.42 .1 .08', fill: '#e57373', on: 4 },
      { d: 'M-.4 -.28 Q-.28 -.16 -.12 -.24', line: T_INK, w: 0.9, on: 4 },
      { d: 'O.16 -.34 .14 .09', fill: '#ff8a80', on: 4 },
      { d: 'M1.25 1.92 Q1.05 .95 2.05 .92 Q2.6 1 2.55 1.5', line: '#8d6e63', w: 1.1, on: 1 },
      { d: 'M.05 1.96 Q.1 1.66 .5 1.7 Q.72 1.75 .7 1.96', line: '#8d6e63', w: 1, on: 0 }
    ]
  },
  {
    key: 'dinosaur', name: 'dinosaur', act: 'walk', place: 'meadow', faces: 1, sound: 'roar', heavy: true, size: 1.2,
    pieces: [['L', 1, 0, 0, 0, 0, '#66bb6a'], ['L', 5, 0, TR, TR, 0, '#66bb6a'], ['M', 4, 0, 2 * TR, TR, 0, '#66bb6a'], ['P', 3, 0, 2 * TR, TR, 1, '#66bb6a'],
      ['Q', 0, 2, 5 * TH, -TH, 0, '#66bb6a'], ['S', 0, 0, -TH, TR, 0, '#43a047'], ['S', 2, 0, 2 * TR, TR, 0, '#43a047']],
    bones: [
      { at: [-0.7, 1.2], on: [0], dir: [-1, 0], reach: 0.75, swing: 14, hz: 0.6 },
      { at: [-0.35, TR], on: [5], swing: 20, hz: 0.9 },
      { at: [2.45, TR], on: [6], swing: 20, hz: 0.9, phase: Math.PI },
      { at: [3.1, -0.7], on: [4], swing: 8, hz: 0.5, phase: 1 },
      { at: [2.9, 0.7], on: [3, 4], swing: 5, hz: 0.5 }
    ],
    eyes: [{ at: [3.2, -1.38], r: 0.19, on: 4 }],
    details: [
      { d: 'M.2 -.02 L.5 -.45 L.8 -.02 Z M.95 -.02 L1.25 -.5 L1.55 -.02 Z M1.7 -.02 L2 -.45 L2.3 -.02 Z', fill: '#ffd54f', line: T_INK, w: 0.8, on: 1 },
      { d: 'M3.5 -1 Q3.2 -.84 2.92 -1.02', line: T_INK, w: 1.1, on: 4 },
      { d: 'O.35 .8 .16 .13 O1.3 .5 .2 .15 O2.1 .55 .13 .1 O.9 1.02 .12 .1', fill: '#a5d6a7', on: 1 }
    ]
  },
  {
    key: 'dog', name: 'dog', act: 'hop', place: 'meadow', faces: -1, sound: 'dog',
    pieces: [['L', 0, 0, 0, 0, 0, '#a1785c'], ['L', 4, 0, 2, 2, 0, '#a1785c'], ['M', 6, 0, 2, 2, 0, '#a1785c'], ['Q', 0, 0, -0.5, -1, 0, '#a1785c'],
      ['S', 2, 0, -0.5, -1, 0, '#efd9c7'], ['S', 4, 0, 0.5, -1, 0, '#6d4c41'], ['P', 1, 2, 2 + TR, 2, 0, '#6d4c41']],
    bones: [
      { at: [3.06, 1.6], on: [6], swing: 26, hz: 2.2 },
      { at: [0.2, -1], on: [5], swing: 8, hz: 1.1 },
      { kind: 'puff', at: [-0.8, -0.5], on: ['tongue'], swing: 0.16, hz: 2.2 }
    ],
    eyes: [{ at: [-0.08, -0.62], r: 0.18, on: 3 }],
    details: [
      { d: 'M-.98 -.5 Q-1.05 -.1 -.8 -.08 Q-.58 -.12 -.7 -.28 Z', fill: '#f06292', line: T_INK, w: 0.6, on: 'tongue' },
      { d: 'O-1.36 -.94 .18 .13', fill: '#263238', on: 4 },
      { d: 'M-.5 -.13 L.5 -.13 L.5 .03 L-.5 .03 Z', fill: '#ef5350', line: T_INK, w: 0.6, on: 3 },
      { d: 'O0 .1 .12 .12', fill: '#ffd54f', line: T_INK, w: 0.6, on: 3 },
      { d: 'O1.3 .62 .42 .32', fill: '#6d4c41', on: 0 },
      { d: 'M1.5 1.94 Q1.55 1.2 2.2 1.15', line: '#6d4c41', w: 1.1, on: 1 }
    ]
  }
];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TANGRAM_FIGURES };
}
