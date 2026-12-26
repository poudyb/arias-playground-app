const HUNT_INK = '#5d4037';
const HUNT_SHADE = '#4e342e';
const HUNT_LAND = '#aed581';

function huntGradient(id, from, to, stops) {
  return '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + from[0] + '" y1="' + from[1] + '" x2="' + to[0] + '" y2="' + to[1] + '">' +
    stops.map(function(stop) { return '<stop offset="' + stop[0] + '" stop-color="' + stop[1] + '"' + (stop.length > 2 ? ' stop-opacity="' + stop[2] + '"' : '') + '/>'; }).join('') +
    '</linearGradient>';
}

function huntAt(x, y, art, scale) {
  return '<g transform="translate(' + x + ' ' + y + ')' + (scale ? ' scale(' + scale + ')' : '') + '">' + art + '</g>';
}

function huntRoomShell(look) {
  const floorY = look.floorY;
  const rise = 560;
  const reach = (1400 - floorY + rise) / rise;
  let boards = '';
  for (let x = look.w / 2 - 78 * 12; x <= look.w / 2 + 78 * 12; x += 78) {
    boards += 'M' + x + ' ' + floorY + ' L' + (look.w / 2 + (x - look.w / 2) * reach).toFixed(1) + ' 1400 ';
  }
  const light = look.light;
  return '<defs>' +
    huntGradient('hunt-wall', [0, 0], [0, floorY], [[0, look.wall[0]], [1, look.wall[1]]]) +
    huntGradient('hunt-floor', [0, floorY], [0, 1000], [[0, look.floor[0]], [1, look.floor[1]]]) +
    huntGradient('hunt-seam', [0, floorY], [0, floorY + 70], [[0, HUNT_SHADE, 0.22], [1, HUNT_SHADE, 0]]) +
    '<pattern id="hunt-stripes" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="30" height="60" fill="' + look.stripe + '"/></pattern>' +
    '</defs>' +
    '<rect x="-3000" y="-3000" width="7200" height="' + (3000 + floorY) + '" fill="url(#hunt-wall)"/>' +
    '<rect x="-3000" y="-3000" width="7200" height="' + (3000 + floorY) + '" fill="url(#hunt-stripes)" opacity="0.35"/>' +
    '<rect x="-3000" y="' + floorY + '" width="7200" height="3000" fill="url(#hunt-floor)"/>' +
    '<path d="' + boards + '" stroke="' + look.board + '" stroke-width="2.5" opacity="0.5"/>' +
    '<rect x="-3000" y="' + floorY + '" width="7200" height="70" fill="url(#hunt-seam)"/>' +
    '<path d="M' + light[0] + ' ' + (floorY + 6) + ' H' + light[1] + ' L' + (light[1] - 150) + ' ' + (floorY + light[2]) + ' H' + (light[0] - 260) + ' Z" fill="#fffde7" opacity="0.45" filter="url(#hunt-haze)"/>' +
    '<rect x="-3000" y="' + (floorY - 20) + '" width="7200" height="22" fill="#fffaf0"/>' +
    '<path d="M-3000 ' + (floorY - 20) + ' H4200" stroke="' + look.board + '" stroke-width="2" opacity="0.6"/>' +
    '<path d="M-3000 ' + (floorY + 2) + ' H4200" stroke="' + look.board + '" stroke-width="3" opacity="0.8"/>';
}

function huntSofa(color, shade, ink) {
  const arm = function(side) {
    return '<path d="M' + side * 192 + ' -40 V-116 Q' + side * 192 + ' -150 ' + side * 164 + ' -150 Q' + side * 136 + ' -150 ' + side * 136 + ' -116 V-40 Z" fill="' + color + '"/>' +
      '<path d="M' + side * 178 + ' -136 Q' + side * 164 + ' -142 ' + side * 150 + ' -134" stroke="#ffffff" stroke-width="4" opacity="0.5"/>';
  };
  const leg = function(side) {
    return '<path d="M' + side * 168 + ' -16 L' + side * 162 + ' 0 H' + side * 148 + ' L' + side * 144 + ' -16 Z" fill="#8d6e63" stroke="#5d4037"/>';
  };
  return '<ellipse cy="2" rx="200" ry="16" fill="' + HUNT_SHADE + '" opacity="0.28" stroke="none" filter="url(#hunt-soft)"/>' +
    '<g stroke="' + ink + '">' + leg(-1) + leg(1) +
    '<path d="M-150 -70 V-178 Q-150 -200 -128 -200 Q-72 -208 -4 -200 V-70 Z" fill="' + color + '"/>' +
    '<path d="M4 -70 V-200 Q72 -208 128 -200 Q150 -200 150 -178 V-70 Z" fill="' + color + '"/>' +
    '<path d="M-130 -186 Q-76 -192 -26 -186 M26 -186 Q76 -192 130 -186" stroke="#ffffff" stroke-width="4" opacity="0.45"/>' +
    '<path d="M-148 -100 Q-74 -110 0 -102 Q74 -110 148 -100 L150 -64 H-150 Z" fill="' + color + '"/>' +
    '<path d="M0 -102 V-64" />' +
    '<rect x="-182" y="-70" width="364" height="56" rx="16" fill="' + shade + '"/>' +
    arm(-1) + arm(1) + '</g>';
}

function huntBunny(ink) {
  return '<g stroke="' + ink + '" stroke-width="3.5">' +
    '<path d="M-14 -96 Q-26 -150 -14 -160 Q-2 -150 -4 -98 Z M14 -96 Q26 -150 14 -160 Q2 -150 4 -98 Z" fill="#fafafa"/>' +
    '<path d="M-13 -104 Q-19 -138 -14 -148 Q-8 -138 -9 -104 Z M13 -104 Q19 -138 14 -148 Q8 -138 9 -104 Z" fill="#f8bbd0" stroke="none"/>' +
    '<path d="M-34 0 Q-44 -46 -22 -62 Q0 -72 22 -62 Q44 -46 34 0 Z" fill="#fafafa"/>' +
    '<path d="M-30 -84 Q-32 -112 0 -114 Q32 -112 30 -84 Q28 -60 0 -58 Q-28 -60 -30 -84 Z" fill="#fafafa"/>' +
    '<path d="M-36 -2 Q-40 -16 -24 -16 Q-12 -14 -12 -2 Z M36 -2 Q40 -16 24 -16 Q12 -14 12 -2 Z" fill="#eeeeee"/>' +
    '<path d="M-11 -88 v3 M11 -88 v3" stroke="#3e2723" stroke-width="5"/>' +
    '<path d="M-4 -77 Q0 -73 4 -77 M0 -75 V-70" stroke-width="2.5"/>' +
    '<path d="M-22 -76 q4 2 7 0 M22 -76 q-4 2 -7 0" stroke="#f48fb1" stroke-width="4" opacity="0.8"/>' +
    '</g>';
}

function huntToyShelf(w, h) {
  const wood = '#d9a46c';
  const ink = '#8a5a35';
  const cubby = function(x, basket) {
    const half = w / 4 - 16;
    return '<path d="M' + (x - half) + ' -14 V' + (-h + 40) + ' Q' + (x - half) + ' ' + (-h + 18) + ' ' + x + ' ' + (-h + 18) + ' Q' + (x + half) + ' ' + (-h + 18) + ' ' + (x + half) + ' ' + (-h + 40) + ' V-14 Z" fill="#a1785a"/>' +
      '<path d="M' + (x - half + 6) + ' ' + (-h * 0.55) + ' Q' + (x - half / 2) + ' ' + (-h * 0.6) + ' ' + x + ' ' + (-h * 0.55) + ' Q' + (x + half / 2) + ' ' + (-h * 0.6) + ' ' + (x + half - 6) + ' ' + (-h * 0.55) + ' L' + (x + half - 12) + ' -16 H' + (x - half + 12) + ' Z" fill="' + basket + '"/>' +
      '<path d="M' + (x - half + 14) + ' ' + (-h * 0.38) + ' H' + (x + half - 14) + ' M' + (x - half + 18) + ' ' + (-h * 0.22) + ' H' + (x + half - 18) + '" stroke-width="2.5" opacity="0.5"/>';
  };
  return '<ellipse cy="2" rx="' + (w / 2 + 10) + '" ry="12" fill="' + HUNT_SHADE + '" opacity="0.28" stroke="none" filter="url(#hunt-soft)"/>' +
    '<g stroke="' + ink + '" stroke-width="3.5">' +
    '<path d="M' + -w / 2 + ' ' + -h + ' V-6 Q' + -w / 2 + ' 0 ' + (-w / 2 + 8) + ' 0 H' + (w / 2 - 8) + ' Q' + w / 2 + ' 0 ' + w / 2 + ' -6 V' + -h + ' Z" fill="' + wood + '"/>' +
    cubby(-w / 4, '#a5d6a7') + cubby(w / 4, '#90caf9') +
    '<path d="M' + (-w / 2 - 10) + ' ' + (-h - 12) + ' Q' + (-w / 2 - 12) + ' ' + -h + ' ' + (-w / 2 - 2) + ' ' + -h + ' H' + (w / 2 + 2) + ' Q' + (w / 2 + 12) + ' ' + -h + ' ' + (w / 2 + 10) + ' ' + (-h - 12) + ' Z" fill="#e8b884"/>' +
    '<path d="M' + (-w / 2 - 6) + ' ' + (-h - 8) + ' H' + (w / 2 + 6) + '" stroke="#ffffff" stroke-width="3" opacity="0.5"/>' +
    '</g>';
}

function huntPlant(ink) {
  const leaf = function(d, fill) { return '<path d="' + d + '" fill="' + fill + '"/>'; };
  return '<ellipse cy="2" rx="30" ry="7" fill="' + HUNT_SHADE + '" opacity="0.28" stroke="none" filter="url(#hunt-soft)"/>' +
    '<g stroke="' + ink + '" stroke-width="3">' +
    leaf('M0 -40 Q-50 -60 -46 -104 Q-10 -90 0 -40 Z', '#66bb6a') +
    leaf('M0 -40 Q46 -64 52 -108 Q12 -96 0 -40 Z', '#81c784') +
    leaf('M0 -40 Q-18 -100 4 -132 Q22 -96 0 -40 Z', '#4caf50') +
    leaf('M0 -40 Q-36 -48 -54 -70 Q-20 -76 0 -40 Z', '#81c784') +
    '<path d="M-26 -42 H26 L20 -4 Q19 0 15 0 H-15 Q-19 0 -20 -4 Z" fill="#e07a5f" stroke="#9c4a35"/>' +
    '<path d="M-28 -48 H28 V-38 H-28 Z" fill="#ee9a7f" stroke="#9c4a35"/>' +
    '</g>';
}

function huntFloorLamp(night) {
  return '<ellipse cy="2" rx="34" ry="8" fill="' + HUNT_SHADE + '" opacity="0.28" stroke="none" filter="url(#hunt-soft)"/>' +
    '<g stroke="#6d4c41" stroke-width="3.5">' +
    '<path d="M-26 0 Q-24 -12 0 -14 Q24 -12 26 0 Z" fill="#a1887f"/>' +
    '<path d="M0 -14 Q-8 -120 2 -214" stroke-width="7"/>' +
    '<path d="M0 -14 Q-8 -120 2 -214" stroke="#bcaaa4" stroke-width="3"/>' +
    '<path d="M-44 -206 L-28 -270 Q2 -278 32 -270 L48 -206 Q2 -198 -44 -206 Z" fill="' + (night ? '#ffe9a8' : '#fff3e0') + '"/>' +
    '<path d="M-30 -262 Q2 -268 30 -262" stroke="#ffffff" stroke-width="3" opacity="0.7"/>' +
    '</g>';
}

function huntLampGlow(x, y) {
  return '<ellipse cx="' + x + '" cy="' + y + '" rx="190" ry="170" fill="#ffd54f" opacity="0.28" filter="url(#hunt-haze)"/>';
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
      ' C' + (outer - side * 2) + ' ' + (rod + 140) + ' ' + (outer + side * 6) + ' ' + (rod + 60) + ' ' + outer + ' ' + rod + ' Z" fill="' + color + '" class="hunt-curtain"/>' +
      '<path d="M' + (outer - side * 8) + ' ' + (rod + 20) + ' C' + (outer - side * 4) + ' ' + (rod + 90) + ' ' + (outer - side * 12) + ' ' + (rod + 150) + ' ' + (outer - side * 8) + ' ' + (half + 20) + '" stroke="#ffffff" stroke-width="3" opacity="0.4" class="hunt-curtain"/>';
  };
  return '<path d="M' + -(reach + 8) + ' ' + rod + ' H' + (reach + 8) + '" stroke-width="7"/>' +
    '<circle cx="' + -(reach + 10) + '" cy="' + rod + '" r="6" fill="#bcaaa4"/><circle cx="' + (reach + 10) + '" cy="' + rod + '" r="6" fill="#bcaaa4"/>' +
    curtain(-1) + curtain(1);
}

function huntTeddy() {
  return '<g stroke="#6d4c41" stroke-width="3">' +
    '<path d="M-22 -22 a10 10 0 1 1 10 -12 M22 -22 a10 10 0 1 0 -10 -12" fill="#bc8a5f"/>' +
    '<path d="M-26 0 Q-28 -34 0 -36 Q28 -34 26 0 Q24 22 0 24 Q-24 22 -26 0 Z" fill="#c9966b"/>' +
    '<path d="M-12 8 Q0 -2 12 8 Q12 18 0 18 Q-12 18 -12 8 Z" fill="#efd3b5"/>' +
    '<path d="M-10 -8 v2 M10 -8 v2" stroke="#3e2723" stroke-width="5"/>' +
    '<path d="M-3 7 h6" stroke="#3e2723" stroke-width="5"/>' +
    '</g>';
}

function huntCounter(left, top, floorY) {
  const ink = '#5f8f86';
  let seams = '';
  let handles = '';
  for (let x = left + 150; x < 4200; x += 150) {
    seams += 'M' + x + ' ' + (top + 26) + ' V' + (floorY - 22) + ' ';
    handles += 'M' + (x - 22) + ' ' + (top + 44) + ' h-14 M' + (x + 22) + ' ' + (top + 44) + ' h14 ';
  }
  return '<rect x="' + left + '" y="' + (top - 92) + '" width="' + (4200 - left) + '" height="92" fill="#dff0e8"/>' +
    '<path d="M' + left + ' ' + (top - 92) + ' H4200" stroke="#b9d9cb" stroke-width="5"/>' +
    '<path d="M' + left + ' ' + (top - 60) + ' Q' + (left + 40) + ' ' + (top - 66) + ' ' + (left + 80) + ' ' + (top - 60) + ' T' + (left + 160) + ' ' + (top - 60) + ' T' + (left + 240) + ' ' + (top - 60) + ' T' + (left + 320) + ' ' + (top - 60) + ' T' + (left + 400) + ' ' + (top - 60) + ' T' + (left + 480) + ' ' + (top - 60) + ' T' + (left + 560) + ' ' + (top - 60) + ' T' + (left + 640) + ' ' + (top - 60) + ' T' + (left + 720) + ' ' + (top - 60) + ' T' + (left + 800) + ' ' + (top - 60) + ' T' + (left + 880) + ' ' + (top - 60) + ' T' + (left + 960) + ' ' + (top - 60) + ' T' + (left + 1040) + ' ' + (top - 60) + '" stroke="#c6e3d6" stroke-width="3"/>' +
    '<rect x="' + left + '" y="' + (floorY - 18) + '" width="' + (4200 - left) + '" height="22" fill="#4f7b74" stroke="none"/>' +
    '<g stroke="' + ink + '" stroke-width="3.5">' +
    '<rect x="' + left + '" y="' + (top + 14) + '" width="' + (4200 - left) + '" height="' + (floorY - top - 32) + '" fill="#a9d6cd"/>' +
    '<path d="' + seams + '" stroke-width="3"/>' +
    '<path d="' + handles + '" stroke="#e0e0e0" stroke-width="7"/>' +
    '<rect x="' + (left - 12) + '" y="' + top + '" width="' + (4212 - left) + '" height="20" rx="5" fill="#f1dcc0" stroke="#b48a63"/>' +
    '<path d="M' + (left - 4) + ' ' + (top + 5) + ' H4200" stroke="#ffffff" stroke-width="3" opacity="0.6"/>' +
    '</g>';
}

function huntFaucet() {
  return '<g stroke="#78909c" stroke-width="3.5">' +
    '<path d="M-16 0 V-8 Q-16 -14 -10 -14 H10 Q16 -14 16 -8 V0 Z" fill="#cfd8dc"/>' +
    '<path d="M0 -14 V-58 Q0 -78 22 -78 Q42 -78 42 -56 V-44" stroke-width="12"/>' +
    '<path d="M0 -14 V-58 Q0 -78 22 -78 Q42 -78 42 -56 V-44" stroke="#eceff1" stroke-width="5"/>' +
    '</g>';
}

function huntKettle() {
  return '<ellipse cy="2" rx="40" ry="6" fill="' + HUNT_SHADE + '" opacity="0.25" stroke="none" filter="url(#hunt-soft)"/>' +
    '<g stroke="#a33a36" stroke-width="3.5">' +
    '<path d="M30 -38 Q52 -44 58 -64 L50 -66 Q44 -52 30 -50" fill="#ef6c63"/>' +
    '<path d="M-22 -60 Q-22 -88 0 -88 Q22 -88 22 -60" stroke="#5d4037" stroke-width="6" fill="none"/>' +
    '<path d="M-36 0 Q-44 -30 -30 -48 Q-16 -62 0 -62 Q16 -62 30 -48 Q44 -30 36 0 Z" fill="#ef6c63"/>' +
    '<path d="M-24 -40 Q-16 -52 -4 -54" stroke="#ffffff" stroke-width="5" opacity="0.7"/>' +
    '<path d="M-8 -62 Q0 -72 8 -62" fill="#5d4037"/>' +
    '</g>';
}

function huntBananas() {
  return '<g stroke="#b88a1a" stroke-width="3">' +
    '<path d="M-34 -6 Q0 14 34 -14 Q36 -20 30 -20 Q0 0 -32 -14 Z" fill="#ffe082"/>' +
    '<path d="M-36 -2 Q2 22 38 -6 Q40 -12 34 -12 Q2 8 -34 -10 Z" fill="#ffd54f"/>' +
    '<path d="M-34 -6 L-44 -16 L-40 -20 L-30 -12" fill="#8d6e63"/>' +
    '</g>';
}

function huntWallShelf(left, y) {
  return '<path d="M' + (left + 30) + ' ' + (y + 14) + ' v26 h26 M' + (left + 170) + ' ' + (y + 14) + ' v26 h26" stroke="#8a5a35" stroke-width="6"/>' +
    '<rect x="' + left + '" y="' + y + '" width="' + (4200 - left) + '" height="16" rx="5" fill="#d9a46c" stroke="#8a5a35" stroke-width="3.5"/>' +
    '<path d="M' + (left + 4) + ' ' + (y + 4) + ' H4200" stroke="#ffffff" stroke-width="3" opacity="0.5"/>';
}

function huntKitchenTable(left, right, top) {
  let hem = 'M' + right + ' ' + (top + 30) + ' V' + (top + 76);
  for (let x = right; x > left; x -= 40) hem += ' Q' + (x - 20) + ' ' + (top + 92) + ' ' + Math.max(left, x - 40) + ' ' + (top + 76);
  hem += ' V' + (top + 30) + ' Z';
  const leg = function(x) {
    return '<path d="M' + (x - 10) + ' ' + (top + 80) + ' L' + (x - 7) + ' 1100 H' + (x + 7) + ' L' + (x + 10) + ' ' + (top + 80) + ' Z" fill="#b07c4f" stroke="#6d4c41" stroke-width="3.5"/>';
  };
  return '<ellipse cx="' + (left + right) / 2 + '" cy="' + (top + 250) + '" rx="' + (right - left) * 0.55 + '" ry="60" fill="' + HUNT_SHADE + '" opacity="0.18" filter="url(#hunt-haze)"/>' +
    leg(left + 50) + leg(right - 50) +
    '<g stroke="#b9a48e" stroke-width="3.5">' +
    '<path d="M' + (left + 34) + ' ' + top + ' H' + (right - 34) + ' L' + right + ' ' + (top + 30) + ' H' + left + ' Z" fill="#fffaf0"/>' +
    '<path d="' + hem + '" fill="#fffaf0"/>' +
    '<path d="M' + left + ' ' + (top + 56) + ' H' + right + '" stroke="#ef9a9a" stroke-width="8"/>' +
    '</g>';
}

function huntPlate(rx) {
  return '<ellipse cy="2" rx="' + (rx + 6) + '" ry="' + rx * 0.2 + '" fill="' + HUNT_SHADE + '" opacity="0.22" stroke="none" filter="url(#hunt-soft)"/>' +
    '<ellipse rx="' + rx + '" ry="' + rx * 0.2 + '" fill="#ffffff" stroke="#9fb7c9" stroke-width="3"/>' +
    '<ellipse rx="' + rx * 0.68 + '" ry="' + rx * 0.12 + '" fill="none" stroke="#cfdde8" stroke-width="2.5"/>';
}

function huntCakeStand() {
  return '<ellipse cy="32" rx="44" ry="7" fill="' + HUNT_SHADE + '" opacity="0.22" stroke="none" filter="url(#hunt-soft)"/>' +
    '<g stroke="#9fb7c9" stroke-width="3">' +
    '<path d="M-26 32 Q0 22 26 32 Z" fill="#ffffff"/>' +
    '<path d="M-6 26 V8 H6 V26 Z" fill="#ffffff"/>' +
    '<ellipse cy="4" rx="70" ry="9" fill="#ffffff"/>' +
    '</g>';
}

function huntVeggieBasket() {
  return '<ellipse cy="2" rx="62" ry="10" fill="' + HUNT_SHADE + '" opacity="0.25" stroke="none" filter="url(#hunt-soft)"/>' +
    '<g stroke-width="3">' +
    '<path d="M-20 -60 Q-34 -96 -22 -112 Q-14 -90 -12 -60 Z M-4 -60 Q-2 -100 12 -116 Q16 -90 6 -60 Z" fill="#81c784" stroke="#2e7d32"/>' +
    '<path d="M-26 -58 L-14 -16 L-6 -58 Z M4 -58 L14 -20 L22 -58 Z" fill="#ff8a3d" stroke="#bf5a1a"/>' +
    '<path d="M18 -62 Q28 -96 46 -100 Q40 -76 30 -60 Z" fill="#66bb6a" stroke="#2e7d32"/>' +
    '<path d="M-56 -56 H56 L46 -4 Q44 2 38 2 H-38 Q-44 2 -46 -4 Z" fill="#d7a86e" stroke="#8a5a35"/>' +
    '<path d="M-50 -38 H50 M-48 -22 H48" stroke="#a97a4a" stroke-width="3"/>' +
    '<path d="M-60 -60 H60" stroke="#8a5a35" stroke-width="8"/>' +
    '</g>';
}

function huntCritterInDoor(kind) {
  switch (kind) {
    case 'teddy':
      return huntTeddy();
    case 'puppy':
      return '<g stroke="#6d4c41" stroke-width="3">' +
        '<path d="M-26 -8 Q-24 -36 0 -36 Q24 -36 26 -8 Q24 22 0 24 Q-24 22 -26 -8 Z" fill="#fff3e0"/>' +
        '<path d="M-22 -30 Q-40 -26 -38 4 Q-30 8 -24 -6 Z M22 -30 Q40 -26 38 4 Q30 8 24 -6 Z" fill="#a1775a"/>' +
        '<path d="M2 -34 Q16 -34 18 -18 Q8 -14 2 -24 Z" fill="#d7b48e" stroke="none"/>' +
        '<path d="M-10 -10 v2 M10 -10 v2" stroke="#3e2723" stroke-width="5"/>' +
        '<path d="M-5 4 Q0 0 5 4 Q0 9 -5 4 Z" fill="#3e2723"/>' +
        '<path d="M-6 12 Q0 16 6 12" stroke-width="2.5"/>' +
        '</g>';
    default:
      throw new Error('No one called ' + kind + ' lives in a tent');
  }
}

function huntTentDoor(top, half, base, critter, flap) {
  const door = 'M0 ' + top + ' L' + half + ' ' + base + ' H' + -half + ' Z';
  return '<path d="' + door + '" fill="#4a3434"/>' +
    '<clipPath id="hunt-door-' + critter + '"><path d="' + door + '"/></clipPath>' +
    '<g clip-path="url(#hunt-door-' + critter + ')"><g class="hunt-peeker" style="--hunt-peek-hide: ' + (base + 45) + 'px; --hunt-peek-show: ' + (base - 43) + 'px">' + huntCritterInDoor(critter) + '</g></g>' +
    '<g class="hunt-flap" style="--hunt-flap-x: ' + -half + 'px; --hunt-flap-y: ' + base + 'px"><path d="' + door + '" fill="' + flap + '"/><path d="M0 ' + top + ' V' + base + '" stroke-width="2.5"/>' +
    '<path d="M-8 ' + (top + 54) + ' Q0 ' + (top + 48) + ' 8 ' + (top + 54) + ' M0 ' + (top + 50) + ' L-6 ' + (top + 66) + ' M0 ' + (top + 50) + ' L6 ' + (top + 66) + '" stroke="#fff59d" stroke-width="4"/></g>';
}

const HUNT_KITCHEN_LOOK = { wall: ['#fff8e6', '#fbe7c4'], floor: ['#dcc6a8', '#c7a884'], board: '#a2805c', stripe: '#fdf0d2' };

const HUNT_GARDEN_HEAVEN = ['#5ec6f5', '#d9f3ff'];
const HUNT_GARDEN_LAND = ['#a5dc86', '#96d478', '#8acb6a', '#7cc25c'];
const HUNT_GARDEN_PATH = '#eadfb0';
const HUNT_GARDEN_NIGHT = '#16224f';

function huntGardenPaint(look) {
  return function(ctx, view, night) {
    const span = view.right - view.left;
    const dim = function(color) { return night ? mixHexColors(color, HUNT_GARDEN_NIGHT, night * 0.62) : color; };
    const heaven = SEASON.heaven || HUNT_GARDEN_HEAVEN;
    const land = SEASON.land || HUNT_GARDEN_LAND;
    const path = SEASON.path || HUNT_GARDEN_PATH;
    const hill = function(y, bump, shift, color) {
      ctx.save();
      ctx.translate(view.left, 0);
      drawHill(ctx, span, view.bottom, y, bump, shift, color);
      ctx.restore();
    };
    const home = function(key, at) {
      ctx.save();
      ctx.translate(at[0], at[1]);
      ctx.scale(at[2], at[2]);
      drawFriendHome(ctx, key, { t: 0, open: 0, night: night }, function() {});
      ctx.restore();
    };
    ctx.save();
    ctx.translate(view.left, view.top);
    ctx.fillStyle = sceneGradient(ctx, look.horizon + 60 - view.top, [mixHexColors(heaven[0], '#0d1440', night), mixHexColors(heaven[1], '#3c4a8c', night)]);
    ctx.fillRect(0, 0, span, look.horizon + 60 - view.top);
    ctx.restore();
    if (night) {
      ctx.save();
      ctx.translate(view.left, view.top);
      drawStars(ctx, span, look.horizon - view.top, 0, night);
      ctx.restore();
    }
    look.clouds.forEach(function(cloud) { drawCloud(ctx, cloud[0], cloud[1], cloud[2], 'rgba(255, 255, 255, ' + (0.92 - night * 0.7) + ')'); });
    hill(look.horizon - 30, 14, 0.6, dim(land[0]));
    home('tree', look.tree);
    home('house', look.house);
    hill(look.horizon + 24, 12, 2.4, dim(land[1]));
    ctx.fillStyle = dim(path);
    ctx.beginPath();
    ctx.moveTo(look.path[0][0] - 8, look.path[0][1]);
    ctx.bezierCurveTo(look.path[1][0] - 30, look.path[1][1], look.path[2][0] - 90, look.path[2][1], look.path[3][0] - 110, view.bottom + 10);
    ctx.lineTo(look.path[3][0] + 110, view.bottom + 10);
    ctx.bezierCurveTo(look.path[2][0] + 90, look.path[2][1], look.path[1][0] + 30, look.path[1][1], look.path[0][0] + 8, look.path[0][1]);
    ctx.closePath();
    ctx.fill();
    hill(look.front, 10, 4.2, dim(land[2]));
    ctx.fillStyle = dim(path);
    ctx.beginPath();
    ctx.moveTo(look.path[2][0] - 80, look.front + 30);
    ctx.bezierCurveTo(look.path[2][0] - 90, look.front + 120, look.path[3][0] - 100, view.bottom - 60, look.path[3][0] - 110, view.bottom + 10);
    ctx.lineTo(look.path[3][0] + 110, view.bottom + 10);
    ctx.bezierCurveTo(look.path[3][0] + 100, view.bottom - 60, look.path[2][0] + 90, look.front + 120, look.path[2][0] + 80, look.front + 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dim('#6fae4c');
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    look.tufts.forEach(function(p) {
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.quadraticCurveTo(p[0] - 2, p[1] - 10, p[0] - 8, p[1] - 16);
      ctx.moveTo(p[0] + 6, p[1]);
      ctx.quadraticCurveTo(p[0] + 6, p[1] - 12, p[0] + 8, p[1] - 22);
      ctx.moveTo(p[0] + 12, p[1]);
      ctx.quadraticCurveTo(p[0] + 14, p[1] - 9, p[0] + 21, p[1] - 14);
      ctx.stroke();
    });
    if (!SEASON.land) {
      ctx.globalAlpha = 1 - night * 0.55;
      look.flowers.forEach(function(p, i) {
        const colors = ['#f06292', '#ffd54f', '#ba68c8', '#ffffff', '#ff8a65'];
        ctx.strokeStyle = '#558b2f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.quadraticCurveTo(p[0] + 2, p[1] - 12, p[0], p[1] - 22);
        ctx.stroke();
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 0.4 + i;
          ctx.moveTo(p[0] + Math.cos(a) * 7 + 6, p[1] - 22 + Math.sin(a) * 7);
          ctx.arc(p[0] + Math.cos(a) * 7, p[1] - 22 + Math.sin(a) * 7, 6, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.fillStyle = '#ffb300';
        ctx.beginPath();
        ctx.arc(p[0], p[1] - 22, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    const b = look.blanket;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(b[0], b[1]);
    ctx.lineTo(b[2], b[1]);
    ctx.lineTo(b[2] + 60, view.bottom + 10);
    ctx.lineTo(b[0] - 60, view.bottom + 10);
    ctx.closePath();
    ctx.fillStyle = dim('#fff5ee');
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = dim('#f7a8a8');
    for (let y = b[1] + 22; y < view.bottom; y += 56) ctx.fillRect(b[0] - 80, y, b[2] - b[0] + 160, 16);
    ctx.restore();
    ctx.strokeStyle = dim('#d98a8a');
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(b[0] - 60, view.bottom + 10);
    ctx.lineTo(b[0], b[1]);
    ctx.lineTo(b[2], b[1]);
    ctx.lineTo(b[2] + 60, view.bottom + 10);
    ctx.stroke();
  };
}

const HUNT_PLAYROOM_LOOK = { wall: ['#fdf0dc', '#f8dfc2'], floor: ['#e7bf91', '#d4a06e'], board: '#b07c4f', stripe: '#f6d6b4' };

const HUNT_SOFA = ['#8ec9d6', '#6fb0c0', '#3d7f91'];

const HUNT_SCENES = [
  {
    key: 'playroom',
    wide: {
      backdrop: huntRoomShell(Object.assign({ w: 1200, floorY: 450, light: [600, 780, 230] }, HUNT_PLAYROOM_LOOK)),
      decor:
        huntAt(492, 470, huntFloorLamp(false)) +
        huntAt(1020, 470, huntToyShelf(270, 110)) +
        huntAt(1100, 360, huntPlant('#2e7d32'), 0.62) +
        huntAt(260, 490, huntSofa(HUNT_SOFA[0], HUNT_SOFA[1], HUNT_SOFA[2])) +
        huntAt(350, 394, huntBunny('#9e9e9e')),
      glow: huntLampGlow(494, 250)
    },
    tall: {
      backdrop: huntRoomShell(Object.assign({ w: 800, floorY: 600, light: [490, 690, 300] }, HUNT_PLAYROOM_LOOK)),
      decor:
        huntAt(620, 615, huntToyShelf(270, 115)) +
        huntAt(608, 500, huntPlant('#2e7d32'), 0.5) +
        huntAt(220, 650, huntSofa(HUNT_SOFA[0], HUNT_SOFA[1], HUNT_SOFA[2])) +
        huntAt(300, 556, huntBunny('#9e9e9e'))
    },
    things: [
      {
        key: 'clock', name: 'clock', shape: 'circle', size: [100, 100], on: [0, 1, 2, 3, 4], wide: [110, 120], tall: [150, 150], fill: '#ff8a65', act: 'tick', eyes: [0, -14, 34], shadow: ['wall'],
        under: '<path d="M-18 -48 L-26 -60 M18 -48 L26 -60" stroke-width="6"/><circle cx="-28" cy="-62" r="9" fill="#ffcc80"/><circle cx="28" cy="-62" r="9" fill="#ffcc80"/>',
        over:
          '<circle r="39" fill="#fffaf0" stroke-width="3"/>' +
          '<path d="M0 -32 V-25 M32 0 H25 M0 32 V25 M-32 0 H-25" stroke-width="4"/>' +
          '<path d="M22.6 -22.6 l-3.5 3.5 M22.6 22.6 l-3.5 -3.5 M-22.6 22.6 l3.5 -3.5 M-22.6 -22.6 l3.5 3.5" stroke-width="2.5"/>' +
          '<g class="hunt-hands"><path d="M0 0 V-24 M0 0 L17 9" stroke="#3e2723" stroke-width="4.5"/></g>' +
          '<circle r="4" fill="#3e2723" stroke="none"/>'
      },
      {
        key: 'mirror', name: 'mirror', shape: 'oval', size: [84, 120], on: [3, 4], wide: [1020, 140], tall: [330, 150], fill: '#ffca6b', act: 'shine', shadow: ['wall'],
        over:
          '<ellipse rx="31" ry="48" fill="#d6effc" stroke-width="3"/>' +
          '<path d="M-14 -22 Q-11 -36 1 -40 M-17 -6 Q-17 -12 -15 -16" stroke="#ffffff" stroke-width="5"/>'
      },
      {
        key: 'window', name: 'window', shape: 'square', size: [200, 200], on: [0, 1, 2, 3, 4], wide: [680, 175], tall: [590, 210], fill: '#bfe3fb', act: 'breeze', eyes: [0, -50, 100], view: true, shadow: ['wall'], ink: '#8a6a52',
        under: huntCurtains(100, '#f48fb1') + '<path d="M-118 100 H118 Q124 100 124 108 V112 Q124 118 118 118 H-118 Q-124 118 -124 112 V108 Q-124 100 -118 100 Z" fill="#fffaf0"/>',
        over: '<path d="M0 -100 V100 M-100 0 H100" stroke="#fffaf0" stroke-width="12"/><path d="M0 -100 V100 M-100 0 H100" stroke-width="2" opacity="0.5"/>'
      },
      {
        key: 'picture', name: 'picture', shape: 'rectangle', size: [132, 96], on: [1, 2, 3, 4], wide: [235, 205], tall: [195, 360], fill: '#d99a5b', act: 'swing', eyes: [0, -10, 40], pivot: [0, -78], shadow: ['wall'],
        under: '<path d="M-36 -48 L0 -76 L36 -48" stroke-width="2.5"/><circle cy="-77" r="4" fill="#8d6e63"/>',
        over:
          '<rect x="-54" y="-36" width="108" height="72" fill="#e3f2fd" stroke-width="2.5"/>' +
          '<path d="M-54 22 Q-24 2 2 16 Q28 2 54 12 V36 H-54 Z" fill="#9ccc65" stroke="none"/>' +
          '<path d="M-36 16 A36 36 0 0 1 36 16" stroke="#ef5350" stroke-width="6" fill="none"/>' +
          '<path d="M-29 16 A29 29 0 0 1 29 16" stroke="#fdd835" stroke-width="6" fill="none"/>' +
          '<path d="M-22 16 A22 22 0 0 1 22 16" stroke="#42a5f5" stroke-width="6" fill="none"/>'
      },
      {
        key: 'balloon', name: 'balloon', shape: 'heart', size: [96, 88], on: [3, 4], wide: [435, 120], tall: [395, 280], fill: '#f06292', act: 'float',
        under: '<path d="M0 44 C-14 80 10 120 -6 160 Q-12 190 -11 224" stroke="#9e9e9e" stroke-width="2.5"/><path d="M-6 44 L0 52 L6 44 Z" fill="#f06292"/>',
        over: '<path d="M-28 -18 Q-30 -32 -16 -38" stroke="#ffffff" stroke-width="7" opacity="0.85"/>'
      },
      {
        key: 'cushion', name: 'cushion', shape: 'square', size: [90, 90], on: [0, 1, 2, 3], wide: [172, 349], tall: [128, 511], fill: '#ffb74d', act: 'squish', eyes: [0, -10, 34], shadow: ['ground', 44, 44],
        over:
          '<rect x="-35" y="-35" width="70" height="70" rx="4" stroke="#fff3e0" stroke-width="3" stroke-dasharray="7 6"/>' +
          '<path d="M-45 -45 l10 6 M45 -45 l-10 6 M45 45 l-10 -6 M-45 45 l10 -6" stroke-width="3"/>' +
          '<circle r="4.5" fill="#ef6c00" stroke="none"/>'
      },
      {
        key: 'hat', name: 'party hat', shape: 'triangle', size: [72, 90], on: [2, 4], wide: [350, 249], tall: [300, 411], fill: '#ba68c8', act: 'hop', eyes: [0, 10, 22],
        under: '<path d="M0 -45 L-8 -58 M0 -45 L0 -60 M0 -45 L8 -58" stroke="#fff176" stroke-width="5"/>',
        over:
          '<path d="M-30 30 L-20 20 L-10 30 L0 20 L10 30 L20 20 L30 30" stroke="#fff176" stroke-width="5"/>' +
          '<path d="M-16 -4 l5 -3 M6 -14 l5 3 M2 6 l5 -2" stroke="#fff176" stroke-width="5"/>'
      },
      {
        key: 'book', name: 'book', shape: 'rectangle', size: [70, 100], on: [1, 2, 3, 4], wide: [930, 309], tall: [530, 448], fill: '#66bb6a', act: 'wobble', eyes: [6, 14, 26], shadow: ['ground', 50, 34],
        over:
          '<path d="M-24 -50 V50" stroke-width="3"/>' +
          '<path d="M14 -30 A14 14 0 1 0 22 -6 A11 11 0 1 1 14 -30 Z" fill="#fff59d" stroke-width="2.5"/>' +
          '<path d="M-12 -34 l2 4 M-6 -14 l2 4 M24 -38 l2 4" stroke="#fff59d" stroke-width="4"/>'
      },
      {
        key: 'nightlight', name: 'night-light', shape: 'star', size: [80, 76], on: [1, 2, 3], wide: [1080, 318], tall: [690, 455], fill: '#ffe066', act: 'twinkle', shadow: ['ground', 42, 30],
        under: '<path d="M-18 40 Q-18 26 0 26 Q18 26 18 40 Z" fill="#b0bec5"/>',
        over: '<path d="M0 -18 L5 -6 L18 -6 L8 2 L12 15 L0 7 L-12 15 L-8 2 L-18 -6 L-5 -6 Z" fill="#fff8d6" stroke="none"/>',
        night: { over: '<circle r="62" fill="#ffe066" opacity="0.35" stroke="none" filter="url(#hunt-haze)"/><path d="M0 -18 L5 -6 L18 -6 L8 2 L12 15 L0 7 L-12 15 L-8 2 L-18 -6 L-5 -6 Z" fill="#ffffff" stroke="none"/>' }
      },
      {
        key: 'ball', name: 'ball', shape: 'circle', size: [90, 90], on: [0, 1, 2, 3, 4], wide: [130, 580], tall: [120, 760], fill: '#42a5f5', act: 'bounce', shadow: ['ground', 46, 40],
        over:
          '<path d="M0 -45 Q-30 -10 -10 44 A45 45 0 0 1 -44 -9 Q-24 -32 0 -45 Z" fill="#ffee58" stroke-width="2.5"/>' +
          '<path d="M0 -45 Q30 -10 10 44 A45 45 0 0 0 44 -9 Q24 -32 0 -45 Z" fill="#ef5350" stroke-width="2.5"/>' +
          '<path d="M0 -45 Q-30 -10 -10 44 M0 -45 Q30 -10 10 44" stroke-width="2.5"/>' +
          '<circle cy="-38" r="6" fill="#ffffff" stroke-width="2"/>'
      },
      {
        key: 'block', name: 'block', shape: 'square', size: [84, 84], on: [0, 1, 2, 3, 4], wide: [880, 520], tall: [560, 700], fill: '#ffa726', act: 'hop', eyes: [0, -17, 36], shadow: ['ground', 42, 42],
        over:
          '<rect x="-32" y="-32" width="64" height="64" rx="5" fill="#ffcc80" stroke-width="3"/>' +
          '<text y="21" text-anchor="middle" font-size="46" font-weight="800" fill="#e65100" stroke="none" style="font-family: var(--font-letters)">A</text>'
      },
      {
        key: 'rug', name: 'rug', shape: 'oval', size: [360, 120], on: [4], wide: [640, 610], tall: [300, 880], fill: '#b39ddb', act: 'squish', face: false,
        over:
          '<ellipse rx="152" ry="48" fill="#d1c4e9" stroke-width="3"/>' +
          '<ellipse rx="116" ry="35" fill="#b39ddb" stroke="#ede7f6" stroke-width="5" stroke-dasharray="14 10"/>' +
          '<ellipse rx="76" ry="22" fill="#ede7f6" stroke-width="3"/>'
      },
      {
        key: 'top', name: 'spinning top', shape: 'diamond', size: [66, 92], on: [3, 4], wide: [640, 608], tall: [300, 878], fill: '#4fc3f7', act: 'spin', face: false, shadow: ['ground', 50, 22],
        under: '<path d="M0 -46 V-58" stroke-width="7"/><circle cy="-62" r="7" fill="#ef5350"/><path d="M0 46 L0 52" stroke-width="5"/>',
        over:
          '<path d="M-33 0 L-27.3 -8 H27.3 L33 0 L27.3 8 H-27.3 Z" fill="#fff176" stroke-width="2.5"/>' +
          '<path d="M-21.5 -16 L-15.8 -24 H15.8 L21.5 -16 Z M-21.5 16 L-15.8 24 H15.8 L21.5 16 Z" fill="#ef5350" stroke-width="2.5"/>'
      },
      {
        key: 'tent', name: 'tent', shape: 'triangle', size: [240, 210], on: [0, 1, 2, 3, 4], wide: [1050, 580], tall: [640, 860], fill: '#ef9a9a', act: 'peek', eyes: [0, 40, 124], shadow: ['ground', 104, 130],
        under: '<path d="M-6 -105 L-22 -134 M6 -105 L20 -136 M0 -105 L2 -138" stroke="#8d6e63" stroke-width="6"/>',
        over:
          '<path d="M0 -105 L-120 105 H-78 Z M0 -105 L120 105 H78 Z" fill="#f8c4cf" stroke-width="2.5"/>' +
          huntTentDoor(-50, 44, 105, 'teddy', '#e57388')
      }
    ]
  },
  {
    key: 'kitchen',
    wide: {
      backdrop: huntRoomShell(Object.assign({ w: 1200, floorY: 500, light: [390, 570, 160] }, HUNT_KITCHEN_LOOK)),
      decor:
        huntCounter(200, 380, 500) +
        huntWallShelf(700, 300) +
        huntAt(480, 380, huntFaucet()) +
        huntAt(345, 380, huntBananas()) +
        huntAt(1040, 380, huntKettle()) +
        huntAt(160, 660, huntVeggieBasket()) +
        huntKitchenTable(300, 1110, 600)
    },
    tall: {
      backdrop: huntRoomShell(Object.assign({ w: 800, floorY: 680, light: [380, 560, 200] }, HUNT_KITCHEN_LOOK)),
      decor:
        huntCounter(196, 560, 680) +
        huntWallShelf(585, 410) +
        huntAt(470, 560, huntFaucet()) +
        huntAt(345, 560, huntBananas()) +
        huntAt(720, 560, huntKettle()) +
        huntKitchenTable(60, 780, 762)
    },
    things: [
      {
        key: 'fridge', name: 'fridge', shape: 'rectangle', size: [160, 440], on: [0, 1, 2, 3, 4], wide: [115, 280], tall: [110, 460], fill: '#e6f0f7', act: 'hum', eyes: [-12, -150, 56], shadow: ['ground', 220, 90], ink: '#7b97ad',
        under: '<path d="M-60 220 V228 M60 220 V228" stroke-width="8"/>',
        over:
          '<path d="M-80 -90 H80" stroke-width="3.5"/>' +
          '<rect x="54" y="-196" width="10" height="80" rx="5" fill="#b0bec5" stroke-width="3"/>' +
          '<rect x="54" y="-66" width="10" height="120" rx="5" fill="#b0bec5" stroke-width="3"/>' +
          '<path d="M-66 -206 V-110 M-66 -74 V200" stroke="#ffffff" stroke-width="5" opacity="0.7"/>'
      },
      {
        key: 'star-magnet', name: 'magnet', shape: 'star', size: [72, 68], on: [1, 2, 3, 4], wide: [115, 150], tall: [110, 330], fill: '#ffd54f', act: 'twinkle', shadow: ['wall'],
        over: '<path d="M-12 -4 Q-10 -12 -2 -14" stroke="#fff8e1" stroke-width="5"/>'
      },
      {
        key: 'heart-magnet', name: 'magnet', shape: 'heart', size: [72, 66], on: [3, 4], wide: [115, 380], tall: [110, 560], fill: '#f06292', act: 'beat', shadow: ['wall'],
        over: '<path d="M-22 -12 Q-24 -24 -12 -28" stroke="#ffffff" stroke-width="5" opacity="0.85"/>'
      },
      {
        key: 'pan', name: 'pan', shape: 'circle', size: [86, 86], on: [0, 1, 2, 3, 4], wide: [285, 130], tall: [285, 300], fill: '#546e7a', act: 'sizzle', ink: '#263238', shadow: ['wall'],
        under: '<path d="M0 -43 V-96" stroke="#263238" stroke-width="14"/><path d="M0 -43 V-96" stroke="#3e2723" stroke-width="8"/><path d="M-7 -110 Q0 -122 7 -110 L0 -100" stroke="#9e9e9e" stroke-width="3"/>',
        over:
          '<circle r="32" fill="#78909c" stroke-width="3"/>' +
          '<path d="M-22 -16 A27 27 0 0 1 -4 -27" stroke="#cfd8dc" stroke-width="5"/>'
      },
      {
        key: 'window', name: 'window', shape: 'square', size: [180, 180], on: [0, 1, 2, 3, 4], wide: [480, 200], tall: [470, 300], fill: '#bfe3fb', act: 'breeze', eyes: [0, -45, 90], view: true, shadow: ['wall'], ink: '#8a6a52',
        under: huntCurtains(90, '#ffcc80') + '<path d="M-106 90 H106 Q112 90 112 98 V100 Q112 106 106 106 H-106 Q-112 106 -112 100 V98 Q-112 90 -106 90 Z" fill="#fffaf0"/>',
        over: '<path d="M0 -90 V90 M-90 0 H90" stroke="#fffaf0" stroke-width="11"/><path d="M0 -90 V90 M-90 0 H90" stroke-width="2" opacity="0.5"/>'
      },
      {
        key: 'plate', name: 'plate', shape: 'circle', size: [86, 86], on: [0, 1, 2, 3, 4], wide: [760, 255], tall: [640, 366], fill: '#fffaf0', act: 'shine', ink: '#8d9fae', shadow: ['ground', 43, 34],
        over: '<circle r="31" fill="#ffffff" stroke="#90caf9" stroke-width="5"/><circle r="31" stroke-width="2"/>'
      },
      {
        key: 'platter', name: 'platter', shape: 'oval', size: [112, 80], on: [3, 4], wide: [875, 258], tall: [742, 370], fill: '#fffaf0', act: 'shine', ink: '#8d9fae', shadow: ['ground', 40, 48],
        over: '<ellipse rx="42" ry="28" fill="#ffffff" stroke="#a5d6a7" stroke-width="5"/><ellipse rx="42" ry="28" stroke-width="2"/>'
      },
      {
        key: 'cereal', name: 'cereal box', shape: 'rectangle', size: [66, 110], on: [1, 2, 3, 4], wide: [260, 324], tall: [250, 505], fill: '#ffb74d', act: 'hop', eyes: [0, -28, 24], shadow: ['ground', 55, 34],
        over:
          '<path d="M-33 -36 Q0 -46 33 -36 V-18 Q0 -28 -33 -18 Z" fill="#e53935" stroke-width="2.5"/>' +
          '<path d="M-22 22 Q0 46 22 22 Z" fill="#ffffff" stroke-width="2.5"/>' +
          '<path d="M-16 20 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0 q4 -6 8 0" fill="#ffe082" stroke-width="2.5"/>'
      },
      {
        key: 'cake', name: 'cake', shape: 'square', size: [104, 104], on: [0, 1, 2, 3, 4], wide: [420, 540], tall: [262, 696], fill: '#f8bbd0', act: 'squish', eyes: [0, -6, 40],
        behind: '<g transform="translate(0 52)">' + huntCakeStand() + '</g>',
        under: '<path d="M0 -52 V-76" stroke="#90caf9" stroke-width="8"/><path d="M0 -80 Q-8 -90 0 -102 Q8 -90 0 -80 Z" fill="#ffd54f" stroke="#ff8f00" stroke-width="2.5"/>',
        over:
          '<path d="M-52 8 H52" stroke="#fffaf0" stroke-width="8"/>' +
          '<path d="M-52 -52 H52 V-30 Q44 -18 38 -30 Q30 -14 22 -30 Q14 -18 6 -30 Q-2 -12 -10 -30 Q-18 -18 -26 -30 Q-34 -14 -42 -30 Q-48 -20 -52 -30 Z" fill="#fffaf0" stroke-width="2.5"/>' +
          '<path d="M-30 -42 l4 2 M-6 -46 l2 4 M16 -44 l4 -2 M36 -42 l2 4" stroke="#ef5350" stroke-width="4"/>'
      },
      {
        key: 'sandwich', name: 'sandwich', shape: 'triangle', size: [110, 96], on: [0, 1, 2, 3, 4], wide: [600, 556], tall: [390, 712], fill: '#e8b866', act: 'hop', eyes: [0, 14, 26], ink: '#9a6a2c',
        behind: '<g transform="translate(0 50)">' + huntPlate(70) + '</g>',
        over:
          '<path d="M0 -34 L42 40 H-42 Z" fill="#fff3d6" stroke="none"/>' +
          '<path d="M-49 38 q6 -8 12 0 q6 -8 12 0 q6 -8 12 0 q6 -8 12 0 q6 -8 12 0 q6 -8 12 0 q6 -8 12 0 q6 -8 12 0 V48 H-49 Z" fill="#9ccc65" stroke="#558b2f" stroke-width="2.5"/>'
      },
      {
        key: 'pizza', name: 'pizza', shape: 'triangle', size: [96, 100], on: [2, 4], wide: [770, 554], tall: [560, 710], fill: '#ffd54f', act: 'hop', eyes: [0, 10, 24], ink: '#b8861b',
        behind: '<g transform="translate(0 52)">' + huntPlate(64) + '</g>',
        over:
          '<path d="M-48 50 H48 L42 34 Q0 28 -42 34 Z" fill="#d9a25f" stroke="#9a6a2c" stroke-width="3"/>' +
          '<path d="M-14 6 q6 -6 12 0 M10 -12 q5 -5 10 0 M2 22 q6 -6 12 0" stroke="#66bb6a" stroke-width="5"/>' +
          '<path d="M-20 34 q2 8 6 0 M8 34 q2 10 6 0" stroke="#ffca28" stroke-width="5"/>'
      },
      {
        key: 'star-cookie', name: 'cookie', shape: 'star', size: [84, 80], on: [2], wide: [930, 556], tall: [700, 718], fill: '#e0a96d', act: 'twinkle', ink: '#9a6a3c',
        behind: '<g transform="translate(0 42)">' + huntPlate(54) + '</g>',
        over: '<path d="M0 -22 L6 -8 L21 -8 L9 2 L13 17 L0 8 L-13 17 L-9 2 L-21 -8 L-6 -8 Z" fill="#fff3e0" stroke="none"/><path d="M-4 -4 l2 3 M5 4 l2 -3 M-2 8 l3 1" stroke="#ef5350" stroke-width="3.5"/>'
      },
      {
        key: 'diamond-cookie', name: 'cookie', shape: 'diamond', size: [66, 92], on: [3, 4], wide: [930, 556], tall: [700, 712], fill: '#e0a96d', act: 'hop', ink: '#9a6a3c',
        behind: '<g transform="translate(0 48)">' + huntPlate(54) + '</g>',
        over: '<path d="M0 -34 L24 0 L0 34 L-24 0 Z" fill="#f8a5c2" stroke-width="2.5"/><path d="M-6 -12 l3 3 M6 -2 l-2 4 M-4 10 l4 1 M3 20 l2 -3" stroke="#fffaf0" stroke-width="3.5"/>'
      }
    ]
  },
  {
    key: 'garden',
    wide: {
      paint: huntGardenPaint({
        horizon: 300, front: 400,
        clouds: [[180, 80, 30], [520, 60, 24], [980, 230, 20]],
        tree: [110, 300, 1.25], house: [930, 318, 1.15],
        path: [[930, 318], [900, 400], [720, 470], [700, 720]],
        tufts: [[40, 470], [360, 450], [660, 520], [1150, 470], [20, 690], [560, 690]],
        flowers: [[60, 520], [120, 690], [390, 690], [585, 440], [1000, 455], [1175, 520], [1080, 510]],
        blanket: [820, 545, 1180]
      })
    },
    tall: {
      paint: huntGardenPaint({
        horizon: 400, front: 500,
        clouds: [[200, 90, 30], [560, 300, 20], [420, 60, 22]],
        tree: [80, 400, 1.3], house: [680, 420, 1.15],
        path: [[680, 420], [640, 500], [380, 560], [420, 1020]],
        tufts: [[30, 560], [320, 520], [760, 520], [40, 780], [330, 980], [770, 800]],
        flowers: [[40, 610], [320, 680], [760, 650], [30, 990], [250, 990], [770, 770], [440, 640]],
        blanket: [330, 830, 790]
      })
    },
    things: [
      {
        key: 'sun', name: 'sun', shape: 'circle', size: [120, 120], on: [0, 1, 2, 3, 4], wide: [1090, 100], tall: [690, 110], fill: '#ffd54f', act: 'shine', face: false, ink: '#e0a800',
        over:
          '<path d="M0 -74 V-90 M0 74 V90 M-74 0 H-90 M74 0 H90 M52 -52 L64 -64 M-52 -52 L-64 -64 M52 52 L64 64 M-52 52 L-64 64" stroke="#ffca28" stroke-width="8"/>' +
          '<circle cx="-20" cy="-10" r="6" fill="' + HUNT_INK + '" stroke="none"/>' +
          '<circle cx="20" cy="-10" r="6" fill="' + HUNT_INK + '" stroke="none"/>' +
          '<path d="M-22 16 Q0 34 22 16" stroke="' + HUNT_INK + '"/>' +
          '<path d="M-36 4 q6 4 12 0 M24 4 q6 4 12 0" stroke="#ff8a65" stroke-width="5" opacity="0.7"/>',
        night: {
          name: 'moon',
          fill: '#fff3c4',
          over: '<path d="M-30 -8 Q-20 0 -10 -8 M10 -8 Q20 0 30 -8" stroke="' + HUNT_INK + '" stroke-width="5"/><path d="M-14 18 Q0 28 14 18" stroke="' + HUNT_INK + '" stroke-width="5"/><circle cx="26" cy="30" r="8" fill="#f0e2a8" stroke="none"/><circle cx="-30" cy="26" r="5" fill="#f0e2a8" stroke="none"/>'
        }
      },
      {
        key: 'kite', name: 'kite', shape: 'diamond', size: [100, 146], on: [3, 4], wide: [820, 150], tall: [530, 210], fill: '#ff8a65', act: 'flutter', pivot: [0, 0],
        behind: '<path d="M0 0 Q-40 200 -110 350" stroke="#8d6e63" stroke-width="2.5"/><path d="M-110 346 V366" stroke="#8d6e63" stroke-width="7"/><ellipse cx="-110" cy="366" rx="12" ry="3" fill="' + HUNT_SHADE + '" opacity="0.3" stroke="none"/>',
        under: '<path d="M0 73 C18 100 -16 118 6 142 C20 160 -6 176 4 196" stroke-width="3"/><path d="M-10 104 L0 110 L-10 116 Z M10 104 L0 110 L10 116 Z M-6 150 L4 156 L-6 162 Z M14 150 L4 156 L14 162 Z" fill="#4fc3f7" stroke-width="2"/>',
        over: '<path d="M0 -73 L50 0 L0 0 Z M0 0 L-50 0 L0 73 Z" fill="#fff176" stroke="none"/><path d="M0 -73 V73 M-50 0 H50" stroke-width="3"/>'
      },
      {
        key: 'star-balloon', name: 'balloon', shape: 'star', size: [104, 99], on: [1, 2, 3, 4], wide: [230, 257], tall: [140, 330], fill: '#fff176', act: 'float',
        under: '<path d="M0 46 C-8 90 30 140 50 222" stroke="#8d8d8d" stroke-width="2.5"/>',
        over: '<path d="M-14 -4 Q-12 -14 -2 -16" stroke="#ffffff" stroke-width="5"/>'
      },
      {
        key: 'heart-balloon', name: 'balloon', shape: 'heart', size: [96, 88], on: [3, 4], wide: [350, 287], tall: [260, 360], fill: '#f06292', act: 'float',
        under: '<path d="M0 44 C6 90 -40 130 -70 192" stroke="#8d8d8d" stroke-width="2.5"/>',
        over: '<path d="M-28 -16 Q-30 -30 -18 -36" stroke="#ffffff" stroke-width="6" opacity="0.85"/>'
      },
      {
        key: 'tent', name: 'tent', shape: 'triangle', size: [210, 182], on: [0, 1, 2, 3, 4], wide: [280, 570], tall: [190, 640], fill: '#4fc3f7', act: 'peek', eyes: [0, 40, 104], shadow: ['ground', 91, 120], ink: '#1f6f99',
        under: '<path d="M-6 -91 L-14 -108 M6 -91 L14 -108" stroke="#8d6e63" stroke-width="5"/><path d="M-105 91 L-124 96 M105 91 L124 96" stroke="#8d6e63" stroke-width="3"/>',
        over: '<path d="M0 -91 L-105 91 H-70 Z M0 -91 L105 91 H70 Z" fill="#b3e5fc" stroke-width="2.5"/>' + huntTentDoor(-40, 40, 91, 'puppy', '#29a3dc')
      },
      {
        key: 'sandbox', name: 'sandbox', shape: 'rectangle', size: [250, 80], on: [0, 1, 2, 3, 4], wide: [540, 455], tall: [560, 610], fill: '#c98d4b', act: 'wobble', shadow: ['ground', 40, 130], ink: '#7a5230',
        under:
          '<path d="M-120 -40 Q-70 -66 -10 -54 Q50 -70 120 -40 Z" fill="#f6dfa4" stroke="#c9a764" stroke-width="3"/>' +
          '<path d="M56 -40 L52 -76 H84 L80 -40 Z" fill="#ef5350" stroke="#b71c1c" stroke-width="3"/><path d="M50 -76 Q68 -96 86 -76" stroke="#b71c1c" stroke-width="3"/>' +
          '<path d="M-60 -48 L-84 -98" stroke="#8d6e63" stroke-width="6"/><path d="M-56 -40 Q-48 -58 -62 -62 Q-74 -54 -66 -38 Z" fill="#42a5f5" stroke="#1565c0" stroke-width="3"/>',
        over: '<path d="M-125 -14 H125 M-125 14 H125" stroke-width="3" opacity="0.6"/><path d="M-110 -40 V40 M110 -40 V40" stroke-width="3" opacity="0.6"/>'
      },
      {
        key: 'crate', name: 'crate', shape: 'square', size: [96, 96], on: [0, 1, 2, 3, 4], wide: [900, 470], tall: [640, 760], fill: '#d7a86e', act: 'hop', eyes: [0, 4, 32], shadow: ['ground', 48, 50], ink: '#8a5a35',
        under: '<path d="M-40 -46 Q-44 -74 -22 -70 Q-16 -88 2 -80 Q16 -92 28 -74 Q46 -76 42 -46 Z" fill="#81c784" stroke="#2e7d32" stroke-width="3"/><path d="M-20 -60 Q-10 -70 0 -62 M8 -66 Q18 -72 26 -62" stroke="#2e7d32" stroke-width="3"/>',
        over: '<path d="M-48 -18 H48 M-48 18 H48" stroke-width="5"/><path d="M-48 -18 H48 M-48 18 H48" stroke="#b98450" stroke-width="2"/><path d="M-40 -46 V46 M40 -46 V46" stroke-width="3" opacity="0.6"/>'
      },
      {
        key: 'wand', name: 'wand', shape: 'star', size: [88, 84], on: [2], wide: [130, 600], tall: [300, 780], fill: '#fff176', act: 'twinkle', shadow: ['ground', 48, 40],
        under: '<path d="M8 30 L34 48" stroke="#ba68c8" stroke-width="9"/>',
        over: '<path d="M-14 -4 Q-12 -14 -2 -16" stroke="#ffffff" stroke-width="5"/><path d="M36 -36 l0 10 M31 -31 l10 0 M-40 22 l0 8 M-44 26 l8 0" stroke="#ffd54f" stroke-width="3"/>'
      },
      {
        key: 'ball', name: 'ball', shape: 'circle', size: [90, 90], on: [0, 1, 2, 3, 4], wide: [470, 610], tall: [420, 750], fill: '#ef5350', act: 'bounce', shadow: ['ground', 46, 40],
        over: '<path d="M-45 0 Q0 22 45 0" stroke="#ffffff" stroke-width="9"/><path d="M-45 0 Q0 22 45 0" stroke-width="2"/><path d="M-26 -20 Q-20 -32 -6 -36" stroke="#ffffff" stroke-width="6" opacity="0.8"/>'
      },
      {
        key: 'pond', name: 'pond', shape: 'oval', size: [190, 80], on: [3, 4], wide: [640, 620], tall: [180, 880], fill: '#81d4fa', act: 'ripple', face: false, ink: '#4a8fb0',
        under: '<path d="M-92 -10 Q-96 -50 -90 -70 M-80 -8 Q-80 -40 -72 -56 M86 -10 Q90 -44 84 -64" stroke="#689f38" stroke-width="4"/><path d="M-94 -68 q-4 -14 4 -20 q4 10 -4 20 Z M-74 -54 q-4 -12 4 -18 q4 10 -4 18 Z M82 -62 q-4 -14 4 -20 q4 10 -4 20 Z" fill="#8d6e63" stroke="#5d4037" stroke-width="2.5"/>',
        over:
          '<ellipse rx="80" ry="30" fill="#4fc3f7" stroke="none" opacity="0.45"/>' +
          '<path d="M-48 -6 a18 8 0 1 0 14 -6 L-40 -4 Z" fill="#81c784" stroke="#388e3c" stroke-width="2.5"/>' +
          '<path d="M30 8 a16 7 0 1 0 12 -6 L24 8 Z" fill="#81c784" stroke="#388e3c" stroke-width="2.5"/>' +
          '<path d="M-6 14 q14 -6 28 0 M-70 10 q12 -5 24 0" stroke="#e1f5fe" stroke-width="3"/>'
      },
      {
        key: 'watermelon', name: 'watermelon', shape: 'triangle', size: [96, 88], on: [2, 4], wide: [860, 620], tall: [420, 905], fill: '#ef5350', act: 'hop', eyes: [0, 8, 26], shadow: ['ground', 44, 50], ink: '#2e7d32',
        over:
          '<path d="M-48 44 H48 L42 32 H-42 Z" fill="#66bb6a" stroke="none"/><path d="M-42 32 H42 L37 24 H-37 Z" fill="#fff3e0" stroke="none"/>' +
          '<path d="M-10 -6 l-2 6 M12 2 l-2 6 M-22 12 l-2 6 M2 14 l-2 6 M22 14 l-2 6 M0 -20 l-2 6" stroke="#3e2723" stroke-width="5"/>'
      },
      {
        key: 'juice', name: 'juice box', shape: 'rectangle', size: [62, 100], on: [1, 2, 3, 4], wide: [980, 615], tall: [540, 900], fill: '#ffab40', act: 'hop', eyes: [0, -24, 24], shadow: ['ground', 50, 34], ink: '#a8580c',
        under: '<path d="M14 -50 V-74 L26 -86" stroke="#ef5350" stroke-width="6"/>',
        over:
          '<path d="M-31 -2 H31 V30 H-31 Z" fill="#fff3e0" stroke-width="2.5"/>' +
          '<path d="M-12 22 Q-14 4 0 0 Q14 4 12 22 Z" fill="#81c784" stroke="#2e7d32" stroke-width="2.5"/><path d="M0 0 V22" stroke="#2e7d32" stroke-width="2"/>'
      },
      {
        key: 'present', name: 'present', shape: 'square', size: [92, 92], on: [0, 1, 2, 3, 4], wide: [1110, 615], tall: [680, 900], fill: '#ba68c8', act: 'unwrap', eyes: [0, 8, 40], shadow: ['ground', 46, 50], ink: '#6a1b9a',
        over:
          '<path d="M-12 -26 H12 V46 H-12 Z" fill="#fff176" stroke-width="2.5"/>' +
          '<g class="hunt-burst"><path d="M-30 -70 l0 -16 M-38 -78 l16 0 M30 -76 l0 -18 M21 -85 l18 0 M0 -96 l0 -14 M-7 -103 l14 0" stroke="#ffd54f" stroke-width="5"/><path d="M-50 -60 l6 6 M46 -58 l-6 6" stroke="#f06292" stroke-width="5"/></g>' +
          '<g class="hunt-lid"><path d="M-6 -50 Q-30 -76 -34 -58 Q-30 -46 -6 -50 Z M6 -50 Q30 -76 34 -58 Q30 -46 6 -50 Z" fill="#fff176" stroke-width="2.5"/>' +
          '<path d="M-52 -50 H52 V-26 H-52 Z" fill="#ce93d8" stroke-width="3"/><path d="M-12 -50 H12 V-26 H-12 Z" fill="#fff176" stroke-width="2.5"/></g>'
      }
    ]
  }
];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { HUNT_SCENES, HUNT_LAND };
}
