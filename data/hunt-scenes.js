const HUNT_INK = '#5d4037';
const HUNT_LAND = '#aed581';

function huntRoom(wall, floor, seam, floorY, seams) {
  return '<rect x="-3000" y="-3000" width="7200" height="' + (3000 + floorY) + '" fill="' + wall + '"/>' +
    '<rect x="-3000" y="' + floorY + '" width="7200" height="3000" fill="' + floor + '"/>' +
    '<rect x="-3000" y="' + (floorY - 14) + '" width="7200" height="16" fill="#fffaf0"/>' +
    '<path d="M-3000 ' + (floorY + 2) + ' H4200" stroke="' + seam + '" stroke-width="4"/>' +
    seams.map(function(y) { return '<path d="M-3000 ' + y + ' H4200" stroke="' + seam + '" stroke-width="3" opacity="0.5"/>'; }).join('');
}

function huntCloud(x, y) {
  return '<path transform="translate(' + x + ' ' + y + ')" d="M-48 18 C-62 -2 -38 -22 -14 -14 C-4 -36 32 -34 40 -14 C62 -20 76 4 62 18 Z" fill="#ffffff" stroke-width="5"/>';
}

function huntTree(x, groundY) {
  return '<path transform="translate(' + x + ' ' + groundY + ')" d="M-26 0 C-14 -4 -10 -30 -9 -70 L-8 -170 H8 L9 -70 C10 -30 14 -4 26 0 Z" fill="#8d6e63"/>' +
    '<path transform="translate(' + x + ' ' + (groundY - 230) + ')" d="M-70 40 C-100 10 -80 -50 -40 -44 C-30 -90 30 -94 46 -54 C86 -58 96 0 70 24 C86 62 40 90 10 76 C-14 98 -64 90 -60 56 Z" fill="#81c784"/>';
}

function huntTufts(points) {
  return '<path d="' + points.map(function(p) { return 'M' + p[0] + ' ' + p[1] + ' q-2 -10 -8 -16 M' + (p[0] + 6) + ' ' + p[1] + ' q0 -12 2 -22 M' + (p[0] + 12) + ' ' + p[1] + ' q2 -9 9 -14'; }).join(' ') + '" stroke="#7cb342" stroke-width="4"/>';
}

function huntTable(left, right, top, feet) {
  const legs = 'M' + (left + 30) + ' ' + top + ' V' + feet + ' M' + (right - 30) + ' ' + top + ' V' + feet;
  return '<path d="' + legs + '" stroke-width="22"/>' +
    '<path d="' + legs + '" stroke="#a1887f" stroke-width="12"/>' +
    '<rect x="' + left + '" y="' + (top - 12) + '" width="' + (right - left) + '" height="24" rx="12" fill="#c08a5c"/>';
}

function huntCurtains(half, color) {
  const rod = -half - 12;
  const reach = half + 34;
  const curtain = function(side) {
    const inner = side * (half + 2);
    const outer = side * reach;
    return '<path d="M' + outer + ' ' + rod + ' H' + inner +
      ' C' + (inner - side * 6) + ' ' + (rod + 60) + ' ' + (inner + side * 4) + ' ' + (rod + 140) + ' ' + (inner - side * 4) + ' ' + (half + 30) +
      ' L' + (outer + side * 4) + ' ' + (half + 36) +
      ' C' + (outer - side * 2) + ' ' + (rod + 140) + ' ' + (outer + side * 6) + ' ' + (rod + 60) + ' ' + outer + ' ' + rod + ' Z" fill="' + color + '" class="hunt-curtain"/>';
  };
  return '<path d="M' + -(reach + 8) + ' ' + rod + ' H' + (reach + 8) + '" stroke-width="7"/>' + curtain(-1) + curtain(1);
}

const HUNT_SCENES = [
  {
    key: 'playroom',
    wide: { backdrop: huntRoom('#fde9d0', '#e8c39e', '#c99f76', 470, [560, 660]), decor: '' },
    tall: { backdrop: huntRoom('#fde9d0', '#e8c39e', '#c99f76', 640, [760, 900]), decor: '' },
    things: [
      {
        key: 'door', name: 'door', shape: 'rectangle', size: [150, 360], on: [0, 1, 2, 3, 4], wide: [170, 290], tall: [110, 460], fill: '#8fc6e8', act: 'open', eyes: [-10, -92, 46], behind: '<rect x="-75" y="-180" width="150" height="360" fill="#5d4037" stroke="none"/>',
        over:
          '<rect x="-55" y="-150" width="90" height="120" rx="8" fill="#a5d3f0" stroke-width="4"/>' +
          '<rect x="-55" y="0" width="90" height="150" rx="8" fill="#a5d3f0" stroke-width="4"/>' +
          '<circle cx="54" cy="-14" r="9" fill="#ffd54f" stroke-width="4"/>'
      },
      {
        key: 'clock', name: 'clock', shape: 'circle', size: [110, 110], on: [0, 1, 2, 3, 4], wide: [350, 140], tall: [300, 160], fill: '#ffab91', act: 'tick', eyes: [0, -14, 36],
        over:
          '<circle r="42" fill="#fffaf0" stroke-width="4"/>' +
          '<path d="M0 -34 V-26 M34 0 H26 M0 34 V26 M-34 0 H-26" stroke-width="4"/>' +
          '<g class="hunt-hands"><path d="M0 0 V-24 M0 0 L18 10"/></g>'
      },
      {
        key: 'window', name: 'window', shape: 'square', size: [180, 180], on: [0, 1, 2, 3, 4], wide: [580, 200], tall: [560, 200], fill: '#bfe3fb', act: 'breeze', eyes: [0, -45, 90], view: true,
        under: huntCurtains(90, '#f48fb1'),
        over: '<path d="M0 -90 V90 M-90 0 H90" stroke-width="8"/>'
      },
      {
        key: 'picture', name: 'picture', shape: 'square', size: [110, 110], on: [0, 1, 2], wide: [950, 190], tall: [300, 420], fill: '#ffb74d', act: 'swing', eyes: [0, -22, 34], pivot: [0, -84],
        under: '<path d="M-30 -55 L0 -84 L30 -55" stroke-width="3"/>',
        over:
          '<rect x="-40" y="-40" width="80" height="80" fill="#fffaf0" stroke-width="4"/>' +
          '<path d="M-28 22 A28 28 0 0 1 28 22" stroke="#ef5350" stroke-width="7"/>' +
          '<path d="M-20 22 A20 20 0 0 1 20 22" stroke="#fdd835" stroke-width="7"/>' +
          '<path d="M-12 22 A12 12 0 0 1 12 22" stroke="#42a5f5" stroke-width="7"/>'
      },
      {
        key: 'mirror', name: 'mirror', shape: 'oval', size: [90, 128], on: [3, 4], wide: [350, 330], tall: [300, 420], fill: '#ffcc80', act: 'shine',
        over:
          '<ellipse rx="33" ry="51" fill="#e1f5fe" stroke-width="4"/>' +
          '<path d="M-17 -24 Q-13 -38 0 -42" stroke="#ffffff" stroke-width="6"/>'
      },
      {
        key: 'sticker', name: 'sticker', shape: 'star', size: [84, 80], on: [1, 2, 3, 4], wide: [580, 390], tall: [455, 440], fill: '#ffd54f', act: 'twinkle',
        over: '<path d="M-12 -4 Q-10 -12 -2 -14" stroke="#fff8e1" stroke-width="5"/>'
      },
      {
        key: 'kite', name: 'kite', shape: 'diamond', size: [100, 146], on: [3, 4], wide: [820, 200], tall: [600, 465], fill: '#ff8a65', act: 'flutter',
        under: '<path d="M0 73 C-20 100 28 116 10 140 C-6 160 22 170 14 178" stroke-width="4"/>',
        over: '<path d="M0 -42 L28 0 L0 42 L-28 0 Z" fill="#ffccbc" stroke-width="4"/>'
      },
      {
        key: 'balloon', name: 'balloon', shape: 'heart', size: [104, 94], on: [3, 4], wide: [1050, 250], tall: [728, 425], fill: '#f06292', act: 'float',
        under: '<path d="M0 46 C-14 90 14 130 -4 196" stroke-width="3"/>',
        over: '<path d="M-30 -18 Q-32 -34 -18 -40" stroke="#ffffff" stroke-width="6"/>'
      },
      {
        key: 'hat', name: 'party hat', shape: 'triangle', size: [84, 112], on: [2, 4], wide: [290, 604], tall: [130, 780], fill: '#ce93d8', act: 'hop', eyes: [0, 4, 24],
        over:
          '<path d="M-32 34 L-21 22 L-10 34 L1 22 L12 34 L23 22 L32 34" stroke="#fff59d" stroke-width="6"/>' +
          '<circle cy="-58" r="11" fill="#fff59d" stroke-width="4"/>'
      },
      {
        key: 'ball', name: 'ball', shape: 'circle', size: [100, 100], on: [0, 1, 2, 3, 4], wide: [430, 610], tall: [330, 770], fill: '#64b5f6', act: 'bounce',
        over: '<path d="M-49 -10 Q0 -34 49 -10 L48 16 Q0 40 -48 16 Z" fill="#fff59d"/>'
      },
      {
        key: 'book', name: 'book', shape: 'rectangle', size: [72, 116], on: [1, 2, 3, 4], wide: [560, 602], tall: [220, 920], fill: '#81c784', act: 'wobble', eyes: [6, 14, 26],
        over: '<path d="M-24 -58 V58"/><path d="M-12 -30 H22 M-12 -14 H14" stroke-width="4"/>'
      },
      {
        key: 'pillow', name: 'pillow', shape: 'star', size: [120, 114], on: [2], wide: [710, 603], tall: [430, 920], fill: '#b39ddb', act: 'squish', face: false,
        over:
          '<circle cx="-14" cy="2" r="5" fill="' + HUNT_INK + '" stroke="none"/>' +
          '<circle cx="14" cy="2" r="5" fill="' + HUNT_INK + '" stroke="none"/>' +
          '<path d="M-11 15 Q0 24 11 15" stroke-width="4"/>'
      },
      {
        key: 'block', name: 'block', shape: 'square', size: [92, 92], on: [3, 4], wide: [710, 614], tall: [430, 924], fill: '#ffb74d', act: 'hop', eyes: [0, -19, 40],
        over:
          '<rect x="-34" y="-34" width="68" height="68" rx="6" stroke="#e65100" stroke-width="4"/>' +
          '<text y="27" text-anchor="middle" font-size="46" font-weight="800" fill="' + HUNT_INK + '" stroke="none" style="font-family: var(--font-letters)">A</text>'
      },
      {
        key: 'tent', name: 'tent', shape: 'triangle', size: [200, 174], on: [0, 1, 2, 3, 4], wide: [960, 573], tall: [600, 760], fill: '#ef9a9a', act: 'wobble',
        over: '<path d="M0 -87 V-8"/><path d="M0 -8 L34 87 H-34 Z" fill="#8d4b4b"/>'
      }
    ]
  },
  {
    key: 'kitchen',
    wide: {
      backdrop: huntRoom('#fff4d6', '#d9c2ae', '#b89a82', 480, [580, 670]),
      decor: '<rect x="755" y="222" width="340" height="18" rx="9" fill="#c08a5c"/>' + huntTable(320, 1160, 442, 680)
    },
    tall: {
      backdrop: huntRoom('#fff4d6', '#d9c2ae', '#b89a82', 700, [800, 920]),
      decor: '<rect x="230" y="420" width="560" height="18" rx="9" fill="#c08a5c"/>' + huntTable(240, 780, 652, 910)
    },
    things: [
      {
        key: 'fridge', name: 'fridge', shape: 'rectangle', size: [170, 520], on: [0, 1, 2, 3, 4], wide: [140, 415], tall: [115, 620], fill: '#e3f2fd', act: 'hum', eyes: [-12, -40, 56],
        under: '<path d="M-56 262 V274 M56 262 V274" stroke-width="10"/>',
        over: '<path d="M-85 -95 H85"/><path d="M62 -228 V-162 M62 -60 V60" stroke-width="10"/>'
      },
      {
        key: 'star-magnet', name: 'magnet', shape: 'star', size: [76, 72], on: [1, 2, 3, 4], wide: [130, 240], tall: [105, 445], fill: '#ffd54f', act: 'twinkle',
        over: '<path d="M-11 -4 Q-9 -11 -2 -13" stroke="#fff8e1" stroke-width="5"/>'
      },
      {
        key: 'heart-magnet', name: 'magnet', shape: 'heart', size: [76, 70], on: [3, 4], wide: [130, 500], tall: [105, 705], fill: '#f06292', act: 'beat',
        over: '<path d="M-22 -12 Q-24 -24 -14 -29" stroke="#ffffff" stroke-width="5"/>'
      },
      {
        key: 'pan', name: 'pan', shape: 'circle', size: [110, 110], on: [0, 1, 2, 3, 4], wide: [350, 210], tall: [300, 210], fill: '#607d8b', act: 'sizzle',
        under:
          '<path d="M0 -50 V-138" stroke-width="24"/>' +
          '<path d="M0 -50 V-138" stroke="#a1887f" stroke-width="13"/>' +
          '<circle cy="-126" r="5" fill="' + HUNT_INK + '" stroke="none"/>',
        over: '<circle r="42" fill="#78909c" stroke-width="4"/><path d="M-26 -12 Q-22 -26 -8 -30" stroke="#b0bec5" stroke-width="6"/>'
      },
      {
        key: 'window', name: 'window', shape: 'square', size: [170, 170], on: [0, 1, 2, 3, 4], wide: [550, 190], tall: [530, 170], fill: '#bfe3fb', act: 'breeze', eyes: [0, -42, 85], view: true,
        under: huntCurtains(85, '#a5d6a7'),
        over: '<path d="M0 -85 V85 M-85 0 H85" stroke-width="8"/>'
      },
      {
        key: 'plate', name: 'plate', shape: 'circle', size: [100, 100], on: [0, 1, 2, 3, 4], wide: [830, 170], tall: [726, 361], fill: '#fffaf0', act: 'shine',
        over: '<circle r="34" stroke="#90caf9" stroke-width="5"/>'
      },
      {
        key: 'platter', name: 'platter', shape: 'oval', size: [150, 92], on: [3, 4], wide: [1010, 174], tall: [590, 365], fill: '#fffaf0', act: 'shine',
        over: '<ellipse rx="54" ry="30" stroke="#90caf9" stroke-width="5"/>'
      },
      {
        key: 'star-cookie', name: 'cookie', shape: 'star', size: [88, 84], on: [2], wide: [850, 388], tall: [320, 369], fill: '#ffcc80', act: 'twinkle',
        over: '<path d="M-13 -9 l6 3 M9 -11 l3 6 M-3 1 l6 -2 M-12 12 l5 -3 M8 10 l-1 6" stroke="#ec407a" stroke-width="4"/>' +
          '<path d="M-2 -14 l4 3 M14 2 l-5 2 M0 13 l4 3" stroke="#42a5f5" stroke-width="4"/>'
      },
      {
        key: 'diamond-cookie', name: 'cookie', shape: 'diamond', size: [70, 100], on: [3, 4], wide: [850, 380], tall: [320, 361], fill: '#ffcc80', act: 'hop',
        over: '<path d="M0 -30 L20 0 L0 30 L-20 0 Z" fill="#f8bbd0" stroke-width="4"/>'
      },
      {
        key: 'pizza', name: 'pizza', shape: 'triangle', size: [96, 100], on: [2, 4], wide: [1010, 380], tall: [450, 361], fill: '#ffd54f', act: 'hop',
        over:
          '<path d="M-48 50 H48 L41 36 H-41 Z" fill="#d9a25f" stroke-width="4"/>' +
          '<path d="M-20 18 Q-10 8 0 18 Q-10 28 -20 18 Z" fill="#7cb342" stroke-width="3"/>' +
          '<path d="M0 -6 Q7 -13 14 -6 Q7 1 0 -6 Z" fill="#7cb342" stroke-width="3"/>'
      },
      {
        key: 'sandwich', name: 'sandwich', shape: 'triangle', size: [116, 100], on: [0, 1, 2, 3, 4], wide: [420, 380], tall: [320, 590], fill: '#d9a25f', act: 'hop',
        over:
          '<path d="M0 -26 L37 38 H-37 Z" fill="#fff3c4" stroke-width="4"/>' +
          '<path d="M-44 44 Q-36 36 -28 44 T-12 44 T4 44 T20 44 T36 44" stroke="#7cb342" stroke-width="5"/>'
      },
      {
        key: 'cake', name: 'cake', shape: 'square', size: [104, 104], on: [0, 1, 2, 3, 4], wide: [570, 378], tall: [460, 588], fill: '#f8bbd0', act: 'squish',
        over:
          '<path d="M-52 -52 H52 V-28 Q44 -16 36 -28 Q28 -16 20 -28 Q12 -16 4 -28 Q-4 -16 -12 -28 Q-20 -16 -28 -28 Q-36 -16 -44 -28 Q-48 -20 -52 -26 Z" fill="#fffaf0"/>' +
          '<path d="M-48 14 H48" stroke="#fffaf0" stroke-width="9"/>' +
          '<path d="M-30 -40 L-24 -44 M0 -42 L6 -38 M28 -44 L34 -40" stroke="#42a5f5" stroke-width="4"/>'
      },
      {
        key: 'cereal', name: 'cereal box', shape: 'rectangle', size: [80, 136], on: [1, 2, 3, 4], wide: [740, 362], tall: [600, 572], fill: '#ffb74d', act: 'hop', eyes: [0, 28, 24],
        over:
          '<path d="M-40 -54 H40" stroke-width="4"/>' +
          '<rect x="-30" y="-36" width="60" height="44" rx="6" fill="#fff3e0" stroke-width="4"/>' +
          '<path d="M-20 -14 Q-10 -24 0 -14 Q10 -4 20 -14" stroke="#e65100" stroke-width="5"/>'
      }
    ]
  },
  {
    key: 'garden',
    wide: {
      backdrop:
        '<rect class="hunt-sky" x="-3000" y="-3000" width="7200" height="7000" fill="#c6e9ff"/>' +
        '<path class="hunt-ground" d="M-3000 410 C-600 380 200 424 600 398 C900 380 1300 420 4200 404 V4000 H-3000 Z" fill="' + HUNT_LAND + '"/>',
      sky: 380,
      decor: huntCloud(250, 80) + huntCloud(820, 60) + huntTree(110, 430) + huntTufts([[60, 520], [400, 520], [770, 520], [1100, 520], [150, 680], [1080, 680]])
    },
    tall: {
      backdrop:
        '<rect class="hunt-sky" x="-3000" y="-3000" width="7200" height="7000" fill="#c6e9ff"/>' +
        '<path class="hunt-ground" d="M-3000 480 C-600 450 200 494 500 468 C700 452 1200 490 4200 474 V4000 H-3000 Z" fill="' + HUNT_LAND + '"/>',
      sky: 450,
      decor: huntCloud(330, 90) + huntCloud(720, 330) + huntTree(110, 500) + huntTufts([[60, 620], [720, 640], [560, 870], [690, 960], [40, 980]])
    },
    things: [
      {
        key: 'sun', name: 'sun', shape: 'circle', size: [120, 120], on: [0, 1, 2, 3, 4], wide: [1090, 110], tall: [680, 120], fill: '#ffd54f', act: 'shine', face: false,
        over:
          '<circle cx="-20" cy="-10" r="6" fill="' + HUNT_INK + '" stroke="none"/>' +
          '<circle cx="20" cy="-10" r="6" fill="' + HUNT_INK + '" stroke="none"/>' +
          '<path d="M-22 16 Q0 34 22 16"/>',
        night: {
          name: 'moon',
          fill: '#fff3c4',
          over: '<path d="M-30 -8 Q-20 0 -10 -8 M10 -8 Q20 0 30 -8" stroke-width="5"/><path d="M-14 18 Q0 28 14 18" stroke-width="5"/>'
        }
      },
      {
        key: 'star-balloon', name: 'balloon', shape: 'star', size: [104, 99], on: [1, 2, 3, 4], wide: [340, 190], tall: [290, 230], fill: '#fff176', act: 'float',
        under: '<path d="M0 40 C-10 90 15 140 0 196" stroke-width="3"/>',
        over: '<path d="M-14 -4 Q-12 -14 -2 -16" stroke="#ffffff" stroke-width="5"/>'
      },
      {
        key: 'heart-balloon', name: 'balloon', shape: 'heart', size: [96, 88], on: [3, 4], wide: [470, 210], tall: [430, 260], fill: '#f06292', act: 'float',
        under: '<path d="M0 43 C12 86 -12 130 2 186" stroke-width="3"/>',
        over: '<path d="M-28 -16 Q-30 -30 -18 -36" stroke="#ffffff" stroke-width="6"/>'
      },
      {
        key: 'kite', name: 'kite', shape: 'diamond', size: [100, 146], on: [3, 4], wide: [660, 170], tall: [560, 250], fill: '#ff8a65', act: 'flutter',
        under: '<path d="M0 73 C-20 98 26 118 8 143 C-6 163 18 178 10 196" stroke-width="4"/>',
        over: '<path d="M0 -42 L28 0 L0 42 L-28 0 Z" fill="#ffccbc" stroke-width="4"/>'
      },
      {
        key: 'sandbox', name: 'sandbox', shape: 'rectangle', size: [250, 80], on: [0, 1, 2, 3, 4], wide: [590, 455], tall: [310, 560], fill: '#c98d4b', act: 'wobble',
        over:
          '<rect x="-111" y="-27" width="222" height="54" rx="4" fill="#ffe0b2" stroke-width="4"/>' +
          '<path d="M-84 27 Q-54 -8 -24 27" fill="#ffcc80" stroke-width="4"/>' +
          '<path d="M46 16 L66 -40" stroke-width="5"/><path d="M38 12 Q34 30 48 30 Q58 24 52 10 Z" fill="#ef5350" stroke-width="4"/>'
      },
      {
        key: 'crate', name: 'crate', shape: 'square', size: [104, 104], on: [0, 1, 2, 3, 4], wide: [880, 452], tall: [620, 550], fill: '#d7a86e', act: 'hop', eyes: [0, 0, 32],
        over: '<path d="M-52 -17 H52 M-52 17 H52" stroke-width="4"/>'
      },
      {
        key: 'tent', name: 'tent', shape: 'triangle', size: [210, 182], on: [0, 1, 2, 3, 4], wide: [280, 570], tall: [200, 710], fill: '#4fc3f7', act: 'wobble',
        over: '<path d="M0 -91 V-6"/><path d="M0 -6 L36 91 H-36 Z" fill="#0277bd"/>'
      },
      {
        key: 'watermelon', name: 'watermelon', shape: 'triangle', size: [96, 88], on: [2, 4], wide: [100, 620], tall: [120, 900], fill: '#ef5350', act: 'hop', eyes: [0, 8, 26],
        over:
          '<path d="M-43 37 H43" stroke="#66bb6a" stroke-width="12"/>' +
          '<ellipse cx="-10" cy="4" rx="3" ry="5" fill="' + HUNT_INK + '" stroke="none"/>' +
          '<ellipse cx="10" cy="4" rx="3" ry="5" fill="' + HUNT_INK + '" stroke="none"/>' +
          '<ellipse cy="20" rx="3" ry="5" fill="' + HUNT_INK + '" stroke="none"/>'
      },
      {
        key: 'ball', name: 'ball', shape: 'circle', size: [96, 96], on: [0, 1, 2, 3, 4], wide: [470, 612], tall: [420, 752], fill: '#ef5350', act: 'bounce',
        over: '<path d="M-47 -9 Q0 -32 47 -9 L46 15 Q0 38 -46 15 Z" fill="#ffffff"/>'
      },
      {
        key: 'pond', name: 'pond', shape: 'oval', size: [190, 80], on: [3, 4], wide: [660, 625], tall: [410, 905], fill: '#81d4fa', act: 'ripple',
        under: huntTufts([[-112, 26], [88, 30]]),
        over: '<path d="M-80 4 Q-64 -6 -48 4 M48 14 Q64 4 80 14" stroke="#e1f5fe" stroke-width="5"/>'
      },
      {
        key: 'wand', name: 'wand', shape: 'star', size: [88, 84], on: [2], wide: [680, 600], tall: [430, 880], fill: '#fff176', act: 'twinkle',
        under:
          '<path d="M-10 26 L-64 92" stroke-width="13"/>' +
          '<path d="M-10 26 L-64 92" stroke="#ce93d8" stroke-width="5"/>',
        over: '<path d="M-12 -4 Q-10 -12 -2 -14" stroke="#ffffff" stroke-width="5"/>'
      },
      {
        key: 'juice', name: 'juice box', shape: 'rectangle', size: [62, 100], on: [1, 2, 3, 4], wide: [840, 610], tall: [560, 750], fill: '#ffab40', act: 'hop',
        under: '<path d="M14 -50 L22 -82 L36 -88" stroke-width="5"/>',
        over: '<rect x="-31" y="-14" width="62" height="30" fill="#fff3e0" stroke-width="4"/>'
      },
      {
        key: 'present', name: 'present', shape: 'square', size: [92, 92], on: [0, 1, 2, 3, 4], wide: [980, 614], tall: [690, 754], fill: '#ba68c8', act: 'hop', eyes: [0, -26, 44],
        under: '<path d="M0 -46 C-24 -72 -36 -48 0 -46 C36 -48 24 -72 0 -46 Z" fill="#fff176" stroke-width="4"/>',
        over:
          '<rect x="-8" y="-46" width="16" height="92" fill="#fff176" stroke-width="4"/>' +
          '<rect x="-46" y="-8" width="92" height="16" fill="#fff176" stroke-width="4"/>'
      }
    ]
  }
];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { HUNT_SCENES, HUNT_LAND };
}
