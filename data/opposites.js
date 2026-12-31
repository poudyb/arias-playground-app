const OPPOSITE_INK = 'stroke="#37474f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';

function oppositeSvg(art) {
  return '<svg class="opposite-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<rect width="100" height="100" fill="none"/>' + art + '</svg>';
}

function beachBall(x, y, r) {
  return '<g transform="translate(' + x + ' ' + y + ') scale(' + r / 40 + ')" ' + OPPOSITE_INK.replace('"3"', '"' + (r > 20 ? 3 : 1.6) * 40 / r + '"') + '>' +
    '<circle r="40" fill="#fff"/>' +
    '<path d="M0 -40 C-30 -22 -30 22 0 40 C-54 40 -54 -40 0 -40 Z" fill="#e53935"/>' +
    '<path d="M0 -40 C30 -22 30 22 0 40 C54 40 54 -40 0 -40 Z" fill="#1e88e5"/>' +
    '<path d="M0 -40 C-14 -20 -14 20 0 40 C14 20 14 -20 0 -40 Z" fill="#fdd835"/></g>';
}

function chickAt(x, y) {
  return '<g transform="translate(' + x + ' ' + y + ')" ' + OPPOSITE_INK.replace('"3"', '"2.4"') + '>' +
    '<path d="M-3 9 V14 M4 9 V14" fill="none"/><path d="M-10 -5 L-16 -1 L-10 4 Z" fill="#fb8c00"/>' +
    '<circle r="10.5" fill="#ffd54f"/><path d="M1 1 C5 7 10 4 9 -1" fill="none"/><circle cx="-4" cy="-3" r="1.2" fill="#37474f"/></g>';
}

function balloonAt(y) {
  return '<g ' + OPPOSITE_INK + '><path d="M36 ' + (y + 20) + ' C31 ' + (y + 27) + ' 41 ' + (y + 31) + ' 36 ' + (y + 38) + '" fill="none"/>' +
    '<ellipse cx="36" cy="' + y + '" rx="16" ry="19" fill="#ec407a"/><path d="M32 ' + (y + 23) + ' L36 ' + (y + 18) + ' L40 ' + (y + 23) + ' Z" fill="#ec407a"/>' +
    '<path d="M27 ' + (y - 5) + ' C28 ' + (y - 11) + ' 32 ' + (y - 13) + ' 35 ' + (y - 13) + '" fill="none" stroke="#fff"/></g>';
}

function arrowPointing(turn) {
  return '<path transform="rotate(' + turn + ' 74 46)" d="M74 20 L92 42 H82 V72 H66 V42 H56 Z" fill="#7cb342" ' + OPPOSITE_INK + '/>';
}

function cupHolding(cup, inside) {
  return '<g ' + OPPOSITE_INK + '><path d="M68 50 C92 46 92 78 65 76" fill="none" stroke-width="11"/><path d="M68 50 C92 46 92 78 65 76" fill="none" stroke="' + cup + '" stroke-width="5.5"/>' +
    inside + '<path d="M16 42 H72 L68 82 C67 90 62 93 56 93 H32 C26 93 21 90 20 82 Z" fill="' + cup + '"/></g>';
}

function houseUnder(sky, window, above) {
  return '<g ' + OPPOSITE_INK + '><rect x="4" y="4" width="92" height="92" rx="14" fill="' + sky + '"/>' + above +
    '<path d="M5.500 76 C26 66 74 66 94.500 76 V82 C94.500 90 90 94.500 82 94.500 H18 C10 94.500 5.500 90 5.500 82 Z" fill="#66bb6a"/>' +
    '<path d="M22 60 H54 V84 H22 Z" fill="#ffe0b2"/><path d="M16 61 L38 43 L60 61 Z" fill="#e57373"/><path d="M31 67 H45 V77 H31 Z" fill="' + window + '"/></g>';
}

function faceWith(color, features) {
  return '<g ' + OPPOSITE_INK + '><circle cx="50" cy="50" r="42" fill="' + color + '"/>' +
    '<ellipse cx="35" cy="42" rx="3.500" ry="5.500" fill="#37474f"/><ellipse cx="65" cy="42" rx="3.500" ry="5.500" fill="#37474f"/>' + features + '</g>';
}

function glassHolding(juice) {
  return '<g ' + OPPOSITE_INK + '><path d="M22 10 H78 L70 86 C69.500 91 67 93 63 93 H37 C33 93 30.500 91 30 86 Z" fill="#e1f5fe"/>' + juice +
    '<path d="M22 10 H78 L70 86 C69.500 91 67 93 63 93 H37 C33 93 30.500 91 30 86 Z" fill="none"/><path d="M34 24 L38 66" fill="none" stroke="#fff" stroke-width="4"/></g>';
}

function bunnyAt(x, y) {
  return '<g transform="translate(' + x + ' ' + y + ')" ' + OPPOSITE_INK + '>' +
    '<ellipse cx="-7" cy="-24" rx="5" ry="14" fill="#fff"/><ellipse cx="7" cy="-24" rx="5" ry="14" fill="#fff"/>' +
    '<path d="M-7 -30 V-18 M7 -30 V-18" stroke="#f48fb1" fill="none"/><circle r="15" fill="#fff"/>' +
    '<circle cx="-5.500" cy="-2" r="1.700" fill="#37474f"/><circle cx="5.500" cy="-2" r="1.700" fill="#37474f"/>' +
    '<path d="M-2 3 H2 L0 5.500 Z" fill="#f48fb1" stroke-width="1.500"/><path d="M0 5.500 C-1 9 -5 9 -6 7 M0 5.500 C1 9 5 9 6 7" fill="none" stroke-width="2"/></g>';
}

const OPPOSITE_PAIRS = [
  [
    { key: 'big', name: 'Big', art: beachBall(58, 52, 38) + chickAt(17, 77) },
    { key: 'small', name: 'Small', art: beachBall(62, 80, 11) + chickAt(30, 77) }
  ],
  [
    { key: 'up', name: 'Up', art: balloonAt(24) + arrowPointing(0) + '<path d="M8 93 H92" fill="none" stroke="#7cb342" stroke-width="7" stroke-linecap="round"/>' },
    { key: 'down', name: 'Down', art: balloonAt(53) + arrowPointing(180) + '<path d="M8 93 H92" fill="none" stroke="#7cb342" stroke-width="7" stroke-linecap="round"/>' }
  ],
  [
    { key: 'hot', name: 'Hot', art: cupHolding('#ef5350', '<path d="M28 34 C20 26 36 20 28 9 M44 34 C36 26 52 20 44 9 M60 34 C52 26 68 20 60 9" fill="none" stroke="#ff8a65" stroke-width="5"/>') },
    { key: 'cold', name: 'Cold', art: cupHolding('#4fc3f7', '<path d="M22 28 L38 22 L44 38 L28 46 Z M46 26 L62 28 L60 46 L44 44 Z" fill="#e1f5fe"/>') +
      '<path d="M44 56 V80 M33.600 62 L54.400 74 M54.400 62 L33.600 74" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' }
  ],
  [
    { key: 'day', name: 'Day', art: houseUnder('#81d4fa', '#b3e5fc', '<path d="M72 10 V15 M72 43 V48 M53 29 H58 M86 29 H91 M59 16 L62 19 M85 16 L82 19 M59 42 L62 39 M85 42 L82 39" stroke="#f9a825" fill="none"/><circle cx="72" cy="29" r="10" fill="#fdd835"/>') },
    { key: 'night', name: 'Night', art: houseUnder('#283593', '#ffeb3b', '<path d="M76 14 A15 15 0 1 0 88 36 A13 13 0 0 1 76 14 Z" fill="#fff59d"/><path d="M20 20 V26 M17 23 H23 M42 14 V20 M39 17 H45 M24 40 V44 M22 42 H26" stroke="#fff59d" stroke-width="2.200" fill="none"/>') }
  ],
  [
    { key: 'happy', name: 'Happy', art: faceWith('#ffd54f', '<path d="M27 58 C34 80 66 80 73 58 Z" fill="#fff"/>') },
    { key: 'sad', name: 'Sad', art: faceWith('#90caf9', '<path d="M32 74 C38 60 62 60 68 74" fill="none"/><path d="M26 32 L38 27 M74 32 L62 27" fill="none"/><path d="M71 52 C64 62 66 69 71 69 C76 69 78 62 71 52 Z" fill="#1e88e5"/>') }
  ],
  [
    { key: 'open', name: 'Open', art: '<g ' + OPPOSITE_INK + '><path d="M22 6 H82 V94 H22 Z" fill="#a1887f"/><path d="M31 15 H73 V94 H31 Z" fill="#fff59d"/><path d="M31 15 L8 25 V98 L31 94 Z" fill="#42a5f5"/><circle cx="14" cy="61" r="2.500" fill="#fdd835"/></g>' },
    { key: 'closed', name: 'Closed', art: '<g ' + OPPOSITE_INK + '><path d="M22 6 H82 V94 H22 Z" fill="#a1887f"/><path d="M31 15 H73 V94 H31 Z" fill="#42a5f5"/><path d="M39 24 H65 V46 H39 Z M39 64 H65 V86 H39 Z" fill="#64b5f6"/><circle cx="66" cy="55" r="3.500" fill="#fdd835"/></g>' }
  ],
  [
    { key: 'full', name: 'Full', art: glassHolding('<path d="M23.200 21 H76.800 L70 86 C69.500 91 67 93 63 93 H37 C33 93 30.500 91 30 86 Z" fill="#fb8c00"/>') },
    { key: 'empty', name: 'Empty', art: glassHolding('') }
  ],
  [
    { key: 'in', name: 'In', art: bunnyAt(50, 44) + '<path d="M14 54 H86 L80 94 H20 Z" fill="#ffb74d" ' + OPPOSITE_INK + '/><path d="M16 66 H84" fill="none" ' + OPPOSITE_INK + '/>' },
    { key: 'out', name: 'Out', art: '<path d="M44 62 H96 L92 94 H48 Z" fill="#ffb74d" ' + OPPOSITE_INK + '/><path d="M45 71 H95" fill="none" ' + OPPOSITE_INK + '/><ellipse cx="22" cy="83" rx="14" ry="11" fill="#fff" ' + OPPOSITE_INK + '/>' + bunnyAt(22, 60) }
  ]
];

const OPPOSITE_ORDER = ['empty', 'day', 'big', 'cold', 'open', 'hot', 'closed', 'out', 'down', 'in', 'up', 'happy', 'small', 'sad', 'night', 'full'];

const OPPOSITES = OPPOSITE_ORDER.map(function(key) {
  const pair = OPPOSITE_PAIRS.find(function(two) { return two.some(function(one) { return one.key === key; }); });
  const own = pair.find(function(one) { return one.key === key; });
  const other = pair.find(function(one) { return one.key !== key; });
  return { key: key, name: own.name, svgMarkup: oppositeSvg(own.art), opposite: other.key };
});

function oppositeOf(item) {
  return OPPOSITES.find(function(one) { return one.key === item.opposite; });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { OPPOSITES, OPPOSITE_PAIRS, oppositeOf };
}
