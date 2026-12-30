const TRICK_COLORS = ['#ef5350', '#ffca28', '#42a5f5', '#66bb6a', '#ab47bc', '#ff7043'];
const TRICK_DYES = ['#ef5350', '#29b6f6', '#66bb6a', '#ffb300', '#ab47bc'];

function trickBump(u, from, to) {
  return Math.sin(Math.max(0, Math.min(1, (u - from) / (to - from))) * Math.PI);
}

const ALIVE_TRICKS = {
  fish: {
    seconds: 1.5, sounds: [['bubbles', 0], ['pop', 0.72]],
    pose: function(u) {
      const cheeks = trickBump(u, 0, 0.75);
      return { sx: 1 + cheeks * 0.12, sy: 1 + cheeks * 0.26, x: -trickBump(u, 0.7, 1) * 0.12 };
    },
    start: function(c) { c.bit('bigbubble', c.at(0.98, 0.52), { follow: [0.98, 0.52], life: 1.08, r: c.size * 0.34 }); },
    times: [[0.72, function(c) { c.spray('bubble', c.at(1.3, 0.5), 14, { r: 0.03, life: 1.6, vx: 0.8, vy: 0.8 }); }]]
  },
  whale: {
    seconds: 1.9, sounds: [['splash', 0], ['whale', 0.05]],
    pose: function(u) { return { y: -trickBump(u, 0.1, 1) * 0.16, turn: Math.sin(u * Math.PI * 4) * 0.05 }; },
    each: function(u, c) { if (u < 0.8) c.spray('drop', c.at(0.66, 0.2), 5, { r: 0.028, vx: 0.75, vy: -2.7, up: true }); }
  },
  octopus: {
    seconds: 1.6, sounds: [['splash', 0], ['boing', 0.45]],
    start: function(c) { c.spray('ink', c.at(0.5, 0.7), 26, { r: 0.17, life: 1.5, vx: 0.9, vy: 0.7 }); },
    times: [[0.35, function(c) { c.dye(TRICK_DYES); }]],
    pose: function(u) { return { sx: 1 + trickBump(u, 0, 0.35) * 0.2, sy: 1 - trickBump(u, 0, 0.35) * 0.25, y: -trickBump(u, 0.35, 1) * 0.2 }; }
  },
  turtle: {
    seconds: 1.8, sounds: [['pop', 0], ['thud', 0.12], ['boing', 0.7]],
    tuck: function(u) { return aliveEase(u / 0.12) * (1 - aliveEase((u - 0.68) / 0.1)); },
    bend: function(p, tuck) {
      const y = p[1] > 0.78 ? 0.72 : p[1];
      const half = 0.348 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 0.7 - y) / 0.7, 2)));
      const off = p[0] - 0.478;
      const x = Math.abs(off) > half + 0.02 ? 0.478 + Math.sign(off) * half * 0.94 : p[0];
      return [p[0] + (x - p[0]) * tuck, p[1] + (y - p[1]) * tuck];
    },
    hides: true,
    pose: function(u) {
      const down = aliveEase(u / 0.12) * (1 - aliveEase((u - 0.68) / 0.1));
      return { y: down * 0.12 - trickBump(u, 0.7, 1) * 0.25, turn: trickBump(u, 0.25, 0.6) * Math.sin(u * 40) * 0.12 };
    }
  },
  rabbit: {
    seconds: 1.6, sounds: [['boing', 0], ['thud', 0.86]],
    pose: function(u, c) {
      const low = trickBump(u, 0, 0.14) + trickBump(u, 0.84, 1);
      return { y: -trickBump(u, 0.1, 0.88) * c.h / c.size * 0.72, sx: 1 + low * 0.22, sy: 1 - low * 0.3 };
    },
    times: [[0.86, function(c) { c.spray('puff', c.at(0.5, 1), 12, { r: 0.07, vx: 0.9, vy: 0.15 }); c.shake(0.35); }]]
  },
  cat: {
    seconds: 1.7, sounds: [['cat', 0], ['whoosh', 0.1]],
    pose: function(u, c) {
      const lap = (c.w / c.size + 1.2) * c.faces;
      let x = lap * aliveEase(u);
      if (u > 0.5) x -= lap;
      return { x: x, y: -trickBump(u, 0, 0.12) * 0.1 - trickBump(u, 0.88, 1) * 0.1, spin: aliveEase(u) * 4 * c.faces };
    }
  },
  dog: {
    seconds: 1.4, sounds: [['dog', 0], ['splash', 0.1]],
    pose: function(u) { return { turn: Math.sin(u * 62) * 0.16 * trickBump(u, 0, 1), sx: 1 + Math.sin(u * 62) * 0.1 * trickBump(u, 0, 1) }; },
    each: function(u, c) { if (u < 0.75) c.spray('drop', c.at(0.2 + Math.random() * 0.7, 0.2 + Math.random() * 0.6), 5, { r: 0.022, vx: 1.9, vy: -1.6, up: true }); }
  },
  fox: {
    seconds: 1.3, sounds: [['yip', 0], ['thud', 0.84]],
    pose: function(u, c) { return { y: -trickBump(u, 0.05, 0.86) * 0.9, spin: -aliveEase((u - 0.05) / 0.8) * 2 * c.faces, middle: true }; },
    times: [[0.84, function(c) { c.spray('puff', c.at(0.5, 1), 7, { r: 0.05, vx: 0.6, vy: 0.1 }); }]]
  },
  bird: {
    seconds: 1.5, sounds: [['cluck', 0], ['pop', 0.3]],
    pose: function(u) { return { y: trickBump(u, 0, 0.35) * 0.08 - trickBump(u, 0.3, 0.8) * 0.22, sx: 1 + trickBump(u, 0, 0.35) * 0.12, sy: 1 - trickBump(u, 0, 0.35) * 0.12 }; },
    times: [[0.3, function(c) { c.bit('egg', c.at(0.45, 0.9), { life: 6, r: c.size * 0.12, heavy: 1.2, vx: (Math.random() - 0.5) * c.size * 0.9 }); }]]
  },
  duck: {
    seconds: 1.8, sounds: [['splash', 0], ['splash', 0.7], ['duck', 0.74]],
    pose: function(u, c) {
      const down = aliveEase(u / 0.18) * (1 - aliveEase((u - 0.7) / 0.14));
      return { turn: down * (1.75 + Math.sin(u * 44) * 0.13) * c.faces, y: down * 0.22 - trickBump(u, 0.74, 1) * 0.3, middle: true };
    },
    start: function(c) { c.spray('drop', c.at(0.5, 0.9), 16, { r: 0.028, vx: 0.8, vy: -1.1, up: true }); },
    each: function(u, c) { if (u > 0.2 && u < 0.7 && Math.random() < 0.4) c.spray('drop', c.home, 2, { r: 0.028, vx: 0.8, vy: -0.9, up: true }); },
    times: [[0.72, function(c) { c.spray('drop', c.home, 20, { r: 0.03, vx: 0.9, vy: -1.4, up: true }); }]]
  },
  swan: {
    seconds: 1.7, sounds: [['twinkle', 0], ['splash', 0.4]],
    pose: function(u) { return { sx: Math.cos(aliveEase(u) * Math.PI * 6), y: -trickBump(u, 0, 1) * 0.12 }; },
    each: function(u, c) { if (Math.random() < 0.4) c.spray('drop', c.at(0.5, 0.95), 2, { r: 0.022, vx: 1.3, vy: -0.6, up: true }); }
  },
  elephant: {
    seconds: 1.9, sounds: [['toot', 0], ['splash', 0.18]],
    tuck: function(u) { return aliveEase(u / 0.16) * (1 - aliveEase((u - 0.8) / 0.18)); },
    bend: function(p, tuck) {
      const along = p[0] > 0.76 && p[1] > 0.44 ? Math.min(1, (p[1] - 0.44) / 0.3) : 0;
      if (!along) return p;
      const angle = -along * tuck * 2.3;
      const dx = p[0] - 0.84;
      const dy = p[1] - 0.46;
      return [0.84 + dx * Math.cos(angle) - dy * Math.sin(angle), 0.46 + dx * Math.sin(angle) + dy * Math.cos(angle)];
    },
    pose: function(u) { return { turn: -trickBump(u, 0, 1) * 0.1 }; },
    each: function(u, c) { if (u > 0.16 && u < 0.78) c.spray('drop', c.at(1.12, 0.26), 6, { r: 0.028, vx: 0.5, push: -0.75, vy: -2.1, up: true }); }
  },
  dinosaur: {
    seconds: 1.6, sounds: [['roar', 0], ['thud', 0.75]],
    pose: function(u) {
      const big = aliveEase(u / 0.25) * (1 - aliveEase((u - 0.7) / 0.2));
      return { sx: 1 + big * 0.5, sy: 1 + big * 0.5, turn: -big * 0.1 + Math.sin(u * 70) * 0.02 * big };
    },
    each: function(u, c) { if (u > 0.1 && u < 0.7) c.shake(0.12); },
    times: [[0.75, function(c) { c.spray('puff', c.at(0.5, 1), 14, { r: 0.08, vx: 1.1, vy: 0.2 }); }]]
  },
  butterfly: {
    behind: true,
    seconds: 1.6, sounds: [['twinkle', 0]],
    start: function(c) { for (let i = 0; i < 9; i++) c.bit('mini', c.at(0.5, 0.5), { life: 2.6, r: c.size * 0.1, vx: Math.cos(i * 0.7) * c.size * 0.75, vy: Math.sin(i * 0.7) * c.size * 0.55 - c.size * 0.1, color: TRICK_COLORS[i % 6] }); },
    pose: function(u) { return { spin: aliveEase(u), sx: 1 + trickBump(u, 0, 0.4) * 0.2, sy: 1 + trickBump(u, 0, 0.4) * 0.2 }; }
  },
  heart: {
    behind: true,
    seconds: 1.4, sounds: [['thud', 0], ['thud', 0.3], ['twinkle', 0.45]],
    pose: function(u) { const beat = trickBump(u, 0, 0.26) * 0.3 + trickBump(u, 0.3, 0.75) * 0.5; return { sx: 1 + beat, sy: 1 + beat }; },
    times: [[0.42, function(c) { c.spray('heart', c.at(0.5, 0.45), 22, { r: 0.06, life: 1.6, vx: 1.3, vy: 1.1 }); }]]
  },
  star: {
    behind: true,
    seconds: 1.5, sounds: [['whoosh', 0], ['twinkle', 0.15]],
    pose: function(u) { return { spin: aliveEase(u) * 3, sx: 1 - trickBump(u, 0.1, 0.9) * 0.25, sy: 1 - trickBump(u, 0.1, 0.9) * 0.25 }; },
    each: function(u, c) { if (u > 0.1 && u < 0.85) c.spray('goldstar', c.at(0.5, 0.5), 1, { r: 0.075, life: 1.4, vx: 1.6, vy: 1.6 }); }
  },
  balloon: {
    seconds: 2.4, sounds: [['whoosh', 0], ['buzz', 0.36], ['pop', 0.92]],
    pose: function(u, c) {
      const full = aliveEase(u / 0.32) * (1 - aliveEase((u - 0.36) / 0.3));
      const off = Math.max(0, Math.min(1, (u - 0.36) / 0.56));
      const wild = Math.sin(off * Math.PI);
      return {
        sx: 1 + full * 0.4 - wild * 0.35, sy: 1 + full * 0.35 - wild * 0.35,
        x: Math.sin(off * Math.PI * 4) * wild * c.w / c.size * 0.36, y: Math.sin(off * Math.PI * 6) * wild * c.h / c.size * 0.3, spin: aliveEase(off) * 3
      };
    },
    each: function(u, c) { if (u > 0.38 && u < 0.9) c.spray('puff', c.at(0.5, 1), 1, { r: 0.05, vx: 0.2, vy: 0.2 }); }
  },
  car: {
    seconds: 1.5, sounds: [['horn', 0], ['whoosh', 0.1], ['thud', 0.82]],
    pose: function(u, c) { const up = trickBump(u, 0.05, 0.85); return { turn: -up * 0.62 * c.faces, x: up * 0.2 * c.faces, y: -up * 0.22 }; },
    each: function(u, c) { if (u < 0.7) c.spray('puff', c.at(0.12, 1), 1, { r: 0.05, vx: 0.5, push: -0.6, vy: 0.1 }); },
    times: [[0.84, function(c) { c.shake(0.25); }]]
  },
  truck: {
    seconds: 1.6, sounds: [['horn', 0], ['pop', 0.2], ['pop', 0.32], ['pop', 0.44]],
    pose: function(u) { return { y: -Math.abs(Math.sin(u * Math.PI * 3)) * 0.12 * (1 - u), turn: -trickBump(u, 0.1, 0.8) * 0.2 }; },
    each: function(u, c) { if (u > 0.15 && u < 0.6 && Math.random() < 0.5) c.spray('ball', c.at(0.25, 0.2), 1, { r: 0.06, life: 3, vx: 0.4, push: -0.5, vy: -1.3, up: true }); }
  },
  train: {
    seconds: 1.8, sounds: [['toot', 0], ['step', 0.3], ['step', 0.45], ['step', 0.6]],
    pose: function(u) { const chug = Math.sin(u * Math.PI * 8) * trickBump(u, 0, 1); return { sx: 1 + chug * 0.13, sy: 1 - chug * 0.1 }; },
    times: [0.02, 0.25, 0.48].map(function(when) {
      return [when, function(c) { c.bit('ring', c.at(0.69, 0), { life: 2.2, r: c.size * 0.1, vy: -c.size * 0.42, vx: -c.size * 0.12 }); }];
    })
  },
  boat: {
    seconds: 1.8, sounds: [['splash', 0], ['toot', 0.35]],
    pose: function(u) { return { spin: aliveEase((u - 0.05) / 0.85), y: trickBump(u, 0.1, 0.8) * 0.25, middle: true }; },
    times: [0.02, 0.5].map(function(when) {
      return [when, function(c) { c.spray('drop', c.home, 22, { r: 0.03, vx: 1.1, vy: -1.4, up: true }); }];
    })
  },
  rocket: {
    seconds: 2, sounds: [['whoosh', 0], ['whoosh', 0.55]],
    pose: function(u, c) {
      const far = c.h / c.size + 1.2;
      const y = -far * aliveEase(u / 0.9);
      return { y: u > 0.45 ? y + far : y, sy: 1 + trickBump(u, 0.05, 0.9) * 0.2 };
    },
    each: function(u, c) { if (u < 0.85) c.spray('flame', c.at(0.5, 1), 3, { r: 0.05, life: 0.5, vx: 0.15, vy: 0.9 }); }
  },
  house: {
    seconds: 2, sounds: [['pop', 0.1], ['cat', 0.18], ['pop', 0.86]],
    pose: function(u) { const wobble = trickBump(u, 0, 0.18) + trickBump(u, 0.82, 1); return { sy: 1 + wobble * 0.12, sx: 1 - wobble * 0.05 }; },
    peek: function(u) { return aliveEase((u - 0.08) / 0.14) * (1 - aliveEase((u - 0.8) / 0.12)); }
  },
  robot: {
    seconds: 1.8, sounds: [['squeak', 0], ['buzz', 0.3]],
    pose: function(u) {
      const beat = u * 8;
      const n = Math.floor(beat);
      return { spin: (n + aliveEase((beat - n) * 2.5)) / 8, y: -trickBump(beat - n, 0, 0.5) * 0.08, middle: true };
    },
    each: function(u, c) { if (Math.random() < 0.3) c.spray('spark', c.at(Math.random(), Math.random()), 1, { r: 0.04, life: 0.7, vx: 0.2, vy: 0.2, colors: TRICK_COLORS }); }
  },
  tree: {
    seconds: 1.7, sounds: [['twinkle', 0], ['boing', 0.1], ['boing', 0.45]],
    pose: function(u) { return { turn: Math.sin(u * 34) * 0.1 * (1 - u), sy: 1 + trickBump(u, 0, 0.2) * -0.08 }; },
    start: function(c) { c.spray('snow', c.at(0.5, 0.35), 34, { r: 0.028, life: 2, vx: 0.8, vy: 0.5, heavy: 0.5 }); },
    times: [[0.1, function(c) { c.spray('ball', c.at(0.5, 0.5), 9, { r: 0.045, life: 3.2, vx: 0.8, vy: -0.7, up: true }); }]]
  }
};
Object.assign(ALIVE_TRICKS, { sailboat: ALIVE_TRICKS.boat, bighouse: ALIVE_TRICKS.house, bigrocket: ALIVE_TRICKS.rocket });

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ALIVE_TRICKS };
}
