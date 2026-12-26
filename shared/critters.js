// The animals of Animal Friends, drawn part by part so that they can walk, chew,
// blink, hug and sleep. A baby is the same drawing as its mother with a bigger
// head on a smaller body, and whatever its own row changes.
//
// drawCritter(ctx, key, pose, baby) draws one standing on (0, 0), about 100 units
// tall; the caller has moved and scaled the canvas. A pose is any of
//   t      a clock, for what never quite stops moving
//   step   how far along the walk is, in radians, and `walk` how much of it shows
//   look   [x, y] from -1 to 1, where the eyes point
//   mouth  0 shut to 1 wide open
//   eyes   'open', 'happy', 'sleep', 'yuck' or 'stuffed'
//   blink  true while the eyes are shut for a moment
//   arms   0 hanging to 1 straight up
//   tilt   how far the head leans, in radians
//   belly  0 to 1, how full it is
//   puff   0 to 1, cheeks blown out
//   lick   0 to 1, how far through licking its lips or smacking its beak
//   held   0 to 1, dangling from a finger
//   hat    draws a hat, its brim 1 wide and centered on (0, 0)
const CRITTERS = {
  cow: {
    fur: '#fffaf0', line: '#5d4037', belly: '#ffe0d1', ears: 'leaf', earIn: '#f8bbd0', horns: '#ffe082', muzzle: 'wide', nose: '#f8a9b8',
    tail: 'tuft', tip: '#4e342e', feet: '#6d4c41', marks: 'patches', mark: '#4e342e', baby: { horns: null, fur: '#fff3e0', mark: '#a1674a', tip: '#a1674a' }
  },
  horse: {
    fur: '#b5713f', line: '#5a3215', belly: '#d9a06c', ears: 'point', earIn: '#e8b98a', head: [25, 29], muzzle: 'long', nose: '#e0b48c', tail: 'hair',
    tip: '#4a2a14', mane: '#4a2a14', feet: '#3e2414', marks: 'blaze', mark: '#fff6ea', baby: { fur: '#d9995f', mane: '#7a4a26', tip: '#7a4a26', head: [27, 28] }
  },
  pig: {
    fur: '#ffb3c6', line: '#a84a66', belly: '#ffd3de', ears: 'fold', earIn: '#ff8fab', muzzle: 'snout', nose: '#ff8fab', tail: 'curl', feet: '#c2607c',
    baby: { fur: '#ffc9d6' }
  },
  sheep: {
    fur: '#fffdf7', line: '#7d7468', belly: '#fffdf7', wool: true, skin: '#5d5148', ears: 'droop', earIn: '#8d7b6e', muzzle: 'small', nose: '#3d342e',
    tail: 'puff', feet: '#4a403a', eyeWhite: true, baby: { skin: '#f3d9c4', line: '#9a8a78', earIn: '#f8bbd0', feet: '#8d7b6e', nose: '#d98b8b', eyeWhite: false }
  },
  hen: {
    fur: '#ffffff', line: '#8a5a3c', belly: '#fff3e0', beak: '#ffa726', comb: '#e53935', wings: true, feet: '#ffa726', birdFeet: true, tail: 'feathers', tip: '#ffe0b2',
    baby: { fur: '#ffe45c', line: '#b07d10', belly: '#fff3a8', comb: null, tuft: true, tail: null }
  },
  dog: {
    fur: '#e0a868', line: '#6b4220', belly: '#fff0dc', ears: 'flop', earIn: '#8d5a30', muzzle: 'dog', nose: '#3e2723', tail: 'wag', feet: '#fff0dc',
    marks: 'eye', mark: '#fff0dc', collar: '#e53935', baby: { fur: '#edc08a', collar: null }
  },
  cat: {
    fur: '#8f9bb3', line: '#424a5e', belly: '#eef1f8', ears: 'cat', earIn: '#f8bbd0', muzzle: 'cat', nose: '#ef7a93', tail: 'long', feet: '#eef1f8',
    marks: 'tabby', mark: '#5f6b85', baby: { fur: '#b4bdd0', mark: '#8792aa' }
  },
  rabbit: {
    fur: '#d9c3ad', line: '#7a5f49', belly: '#fff8f0', ears: 'tall', earIn: '#f8bbd0', muzzle: 'cat', nose: '#ef7a93', teeth: true, tail: 'puff', tip: '#fff8f0', feet: '#fff8f0',
    baby: { fur: '#ebdac8' }
  },
  fox: {
    fur: '#f4772e', line: '#7a3410', belly: '#fff6ec', ears: 'cat', earIn: '#4e342e', cheeks: '#fff6ec', muzzle: 'point', nose: '#3e2723', tail: 'bushy', tip: '#fff6ec',
    feet: '#5a2d14', baby: { fur: '#f79a5e' }
  },
  mouse: {
    fur: '#c3c7cf', line: '#5f6470', belly: '#f3f4f7', ears: 'round', earIn: '#f8bbd0', muzzle: 'point', nose: '#ef7a93', whiskers: true, tail: 'string', tip: '#f0a3b4', feet: '#f0c1cc',
    small: true, baby: { fur: '#dcdfe5' }
  },
  owl: {
    fur: '#a1734c', line: '#54361d', belly: '#f3dfc0', beak: '#ffb300', discs: '#fbeeda', tufts: true, wings: true, feathers: '#c99b6d', feet: '#ffb300', birdFeet: true,
    baby: { fur: '#e6dccd', line: '#84705a', belly: '#fffaf0', feathers: '#d8cbb8', tufts: false, tuft: true }
  },
  bird: {
    fur: '#4fa8ee', line: '#1f4f80', belly: '#ffcf9b', beak: '#ffb300', wings: true, feet: '#f39c12', birdFeet: true, tuft: true, tail: 'feathers', tip: '#2f7fc4', small: true,
    baby: { fur: '#9ccff5', tail: null }
  },
  squirrel: {
    fur: '#c8763a', line: '#663512', belly: '#fff0dc', ears: 'cat', earIn: '#f3c39b', muzzle: 'cat', nose: '#4e342e', teeth: true, tail: 'plume', tip: '#e59a5f', feet: '#8d4e20', small: true,
    baby: { fur: '#dd9a63' }
  },
  frog: {
    fur: '#6cc24a', line: '#2d6b1f', belly: '#e3f6c8', eyesUp: true, head: [34, 23], wideMouth: true, feet: '#4fa336', webbed: true, baby: { draw: 'tadpole' }
  },
  duck: {
    fur: '#fffef8', line: '#8a7340', belly: '#ffffff', beak: '#ff9f1c', bill: true, wings: true, feet: '#ff9f1c', webbed: true, tail: 'feathers', tip: '#f3ead2',
    baby: { fur: '#ffd93b', line: '#a5780a', belly: '#fff0a0', cap: '#b98a3a', tail: null }
  },
  turtle: {
    fur: '#9bcf62', line: '#41661f', belly: '#f4e9b8', shell: '#8d6239', shellMark: '#b98a57', muzzle: 'none', feet: '#7fb548', baby: { fur: '#b9e283', shell: '#a97a4c' }
  },
  penguin: {
    fur: '#37485a', line: '#17222d', belly: '#ffffff', face: '#ffffff', beak: '#ffa726', wings: true, feet: '#ffa726', webbed: true, brow: '#ffd54f',
    baby: { fur: '#a9b6c1', line: '#55636f', belly: '#dfe6eb', cap: '#3d4c5a', brow: null }
  },
  bear: {
    fur: '#ffffff', line: '#6d8494', belly: '#f0f6fa', ears: 'small', earIn: '#c9d9e4', muzzle: 'dog', nose: '#37474f', tail: null, feet: '#eef5f9', baby: {}
  },
  seal: {
    fur: '#8fa5b5', line: '#3f5260', belly: '#cfdbe3', muzzle: 'cat', nose: '#2f3d48', whiskers: true, flippers: true, marks: 'dots', mark: '#6e8696', feet: '#7d95a6',
    baby: { fur: '#ffffff', line: '#7f929f', belly: '#f3f7f9', mark: '#e3ebf0', feet: '#eef3f6' }
  },
  monkey: {
    fur: '#8d5a3b', line: '#452715', belly: '#f3cfa6', face: '#f3cfa6', ears: 'side', earIn: '#f3cfa6', muzzle: 'ape', nose: '#6b4128', tail: 'hook', feet: '#f3cfa6', tuft: true,
    baby: { fur: '#a8714e' }
  },
  tiger: {
    fur: '#ffa53b', line: '#6b3a0c', belly: '#fff6e6', ears: 'small', earIn: '#fff6e6', muzzle: 'cat', nose: '#e57388', whiskers: true, tail: 'long', feet: '#fff6e6',
    marks: 'stripes', mark: '#4a2708', baby: { fur: '#ffbd6b' }
  },
  elephant: {
    fur: '#a9b7c6', line: '#4b5a6a', belly: '#c6d1dc', ears: 'huge', earIn: '#f5b9c8', muzzle: 'trunk', tail: 'tuft', tip: '#4b5a6a', feet: '#8d9cac', tusks: true,
    baby: { fur: '#c0ccd8', tusks: false }
  },
  whale: { draw: 'whale', fur: '#4a90d9', line: '#1d4a80', belly: '#e3f1fc', baby: { fur: '#86bdec' } },
  fish: { draw: 'fish', fur: '#ff8a3c', line: '#8a3a0c', belly: '#ffffff', small: true, baby: { fur: '#ffb27d' } },
  octopus: { draw: 'octopus', fur: '#b06ad4', line: '#552478', belly: '#e6c4f5', baby: { fur: '#cf9ae8' } },
  crab: { draw: 'crab', fur: '#ef5a47', line: '#7d1d12', belly: '#ffb4a8', small: true, baby: { fur: '#f58a7b' } },
  butterfly: { draw: 'butterfly', fur: '#ff8fc0', line: '#6d2b50', belly: '#ffd54f', small: true, baby: { draw: 'caterpillar', fur: '#8bd450', line: '#38701a', belly: '#c9f0a0' } }
};

const drawCritter = (function() {
  let c = null;
  let line = '#000000';

  function oval(x, y, rx, ry, turn) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), turn || 0, 0, Math.PI * 2);
  }

  function ink(fill, wide) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (wide !== 0) {
      c.strokeStyle = line;
      c.lineWidth = wide || 2.4;
      c.stroke();
    }
  }

  function blob(x, y, rx, ry, fill, turn) {
    oval(x, y, rx, ry, turn);
    ink(fill);
  }

  function spot(x, y, rx, ry, fill, turn) {
    oval(x, y, rx, ry, turn);
    c.fillStyle = fill;
    c.fill();
  }

  function shape(d, fill, wide) {
    c.beginPath();
    c.moveTo(d[0], d[1]);
    for (let i = 2; i < d.length; i += 4) c.quadraticCurveTo(d[i], d[i + 1], d[i + 2], d[i + 3]);
    c.closePath();
    ink(fill, wide);
  }

  function curve(d, color, wide) {
    c.beginPath();
    c.moveTo(d[0], d[1]);
    for (let i = 2; i < d.length; i += 4) c.quadraticCurveTo(d[i], d[i + 1], d[i + 2], d[i + 3]);
    c.strokeStyle = color || line;
    c.lineWidth = wide || 2.4;
    c.stroke();
  }

  // A tail or an arm: a fat line with an outline.
  function rope(d, color, wide) {
    curve(d, line, wide + 4.4);
    curve(d, color, wide);
  }

  // A round shape with a bumpy edge, for wool and down.
  function fluffy(x, y, rx, ry, bumps, fill) {
    c.beginPath();
    for (let i = 0; i <= bumps; i++) {
      const a = i / bumps * Math.PI * 2;
      const m = a - Math.PI / bumps;
      if (i) c.quadraticCurveTo(x + Math.cos(m) * rx * 1.24, y + Math.sin(m) * ry * 1.24, x + Math.cos(a) * rx, y + Math.sin(a) * ry);
      else c.moveTo(x + rx, y);
    }
    c.closePath();
    ink(fill);
  }

  function inside(trace, draw) {
    c.save();
    trace();
    c.clip();
    draw();
    c.restore();
  }

  function around(x, y, turn, draw) {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    draw();
    c.restore();
  }

  // ---- The face ----------------------------------------------------------------------

  const SHUT_EYES = ['happy', 'sleep', 'yuck', 'stuffed'];

  function eye(x, y, r, pose, white) {
    const eyes = pose.blink && SHUT_EYES.indexOf(pose.eyes) < 0 ? 'sleep' : pose.eyes;
    if (SHUT_EYES.indexOf(eyes) >= 0) {
      c.strokeStyle = white ? '#ffffff' : '#2b1d16';
      c.lineWidth = r * 0.55;
      c.beginPath();
      if (eyes === 'happy') c.arc(x, y + r * 0.5, r * 1.05, Math.PI * 1.12, Math.PI * 1.88);
      else if (eyes === 'sleep') c.arc(x, y - r * 0.5, r * 1.05, Math.PI * 0.12, Math.PI * 0.88);
      else {
        const s = x < 0 ? 1 : -1;
        c.moveTo(x - r * s, y - r * 0.8);
        c.lineTo(x + r * 0.7 * s, y);
        c.lineTo(x - r * s, y + r * 0.8);
      }
      c.stroke();
      return;
    }
    if (white) spot(x, y, r * 1.45, r * 1.5, '#ffffff');
    const ex = x + pose.look[0] * r * 0.45;
    const ey = y + pose.look[1] * r * 0.4;
    spot(ex, ey, r * 0.92, r * 1.12, '#2b1d16');
    spot(ex - r * 0.3, ey - r * 0.42, r * 0.36, r * 0.38, '#ffffff');
    spot(ex + r * 0.32, ey + r * 0.4, r * 0.17, r * 0.17, '#ffffff');
  }

  function mouth(x, y, wide, pose) {
    const open = pose.mouth;
    if (pose.eyes === 'yuck') {
      curve([x - wide, y + 2, x - wide * 0.5, y - 3, x, y + 1, x + wide * 0.5, y + 5, x + wide, y + 1]);
      shape([x - wide * 0.1, y + 1, x + wide * 0.1, y + 13, x + wide * 0.55, y + 10, x + wide * 0.9, y + 7, x + wide * 0.72, y + 2, x + wide * 0.3, y + 3, x - wide * 0.1, y + 1], '#ff7d90', 1.6);
      return;
    }
    if (open > 0.06) {
      const tall = 1.5 + open * wide * 1.25;
      const across = wide * (0.75 + 0.25 * open);
      const trace = function() { oval(x, y + tall * 0.72, across, tall); };
      trace();
      ink('#7b1f2b', 1.9);
      inside(trace, function() { spot(x, y + tall * 1.65, across * 0.72, tall * 0.62, '#ff7d90'); });
      return;
    }
    if (pose.eyes === 'stuffed') {
      curve([x - wide * 0.5, y + 1, x - wide * 0.25, y - 2, x, y + 1, x + wide * 0.25, y + 4, x + wide * 0.5, y + 1], line, 2);
      return;
    }
    if (pose.lick > 0) {
      const out = Math.sin(pose.lick * Math.PI);
      c.beginPath();
      c.ellipse(x + Math.sin(pose.lick * Math.PI * 4) * wide * 0.5, y + 1, wide * 0.45, Math.max(0.1, wide * 0.9 * out), 0, 0, Math.PI);
      c.closePath();
      ink('#ff7d90', 1.6);
    }
    curve([x - wide * 0.72, y, x - wide * 0.4, y + wide * 0.55, x, y, x + wide * 0.4, y + wide * 0.55, x + wide * 0.72, y], line, 2);
  }

  function whiskers(y) {
    [-1, 1].forEach(function(side) {
      [-3, 1.5, 6].forEach(function(drop) { curve([side * 13, y + drop * 0.5, side * 21, y + drop * 0.9 - 1, side * 29, y + drop * 1.5], line, 1.1); });
    });
  }

  const MUZZLES = {
    none: function(look, y, pose) { mouth(0, y + 6, 7, pose); },
    wide: function(look, y, pose) {
      blob(0, y + 9, 21, 12.5, look.nose);
      spot(-9, y + 5, 2.4, 3.2, line);
      spot(9, y + 5, 2.4, 3.2, line);
      mouth(0, y + 12, 7, pose);
    },
    long: function(look, y, pose) {
      blob(0, y + 13, 17.5, 14, look.nose);
      spot(-7, y + 8, 2.2, 3.2, line);
      spot(7, y + 8, 2.2, 3.2, line);
      mouth(0, y + 17, 7, pose);
    },
    snout: function(look, y, pose) {
      mouth(0, y + 13, 7.5, pose);
      blob(0, y + 4, 12.5, 9, look.nose);
      spot(-4.4, y + 4, 2, 3.4, line);
      spot(4.4, y + 4, 2, 3.4, line);
    },
    small: function(look, y, pose) {
      shape([-4, y + 2, 0, y, 4, y + 2, 3, y + 6, 0, y + 7, -3, y + 6, -4, y + 2], look.nose, 0);
      mouth(0, y + 9, 5.5, pose);
    },
    cat: function(look, y, pose) {
      spot(-6, y + 6, 8, 6.6, look.belly);
      spot(6, y + 6, 8, 6.6, look.belly);
      mouth(0, y + 6, 6.5, pose);
      if (look.teeth && pose.mouth < 0.3 && pose.eyes !== 'yuck') {
        c.beginPath();
        c.rect(-3, y + 7, 6, 5);
        ink('#ffffff', 1.3);
      }
      shape([-4, y - 0.5, 0, y - 2, 4, y - 0.5, 3, y + 4, 0, y + 5, -3, y + 4, -4, y - 0.5], look.nose, 1.3);
      if (look.whiskers) whiskers(y + 4);
    },
    dog: function(look, y, pose) {
      blob(0, y + 8, 14, 10.5, look.belly);
      mouth(0, y + 9, 6.5, pose);
      spot(0, y + 2, 6, 4.4, look.nose);
      spot(-1.8, y + 0.8, 1.7, 1, 'rgba(255, 255, 255, 0.7)');
    },
    point: function(look, y, pose) {
      mouth(0, y + 9, 6, pose);
      spot(0, y + 4, 4.6, 3.8, look.nose);
      spot(-1.3, y + 3, 1.3, 0.9, 'rgba(255, 255, 255, 0.7)');
      if (look.whiskers) whiskers(y + 5);
    },
    ape: function(look, y, pose) {
      spot(-3, y + 3, 1.7, 1.3, look.nose);
      spot(3, y + 3, 1.7, 1.3, look.nose);
      mouth(0, y + 9, 10, pose);
    },
    // It lifts as the mouth opens, and curls to put things in.
    trunk: function(look, y, pose) {
      mouth(0, y + 15, 7, pose);
      if (look.tusks) [-1, 1].forEach(function(side) { shape([side * 7, y + 11, side * 9, y + 22, side * 17, y + 21, side * 14, y + 15, side * 13, y + 9], '#fffdf2', 1.8); });
      const up = Math.min(1, pose.mouth * 1.3 + pose.arms * 0.8);
      const sway = Math.sin(pose.t * 2) * 2;
      rope([0, y - 1, 1, y + 13, 5 + up * 14 + sway, y + 19 - up * 6, 12 + up * 20 + sway, y + 25 - up * 18, 17 + up * 9 + sway, y + 14 - up * 32], look.fur, 9.5);
      [5, 10].forEach(function(down) { curve([-4, y + down, 0, y + down + 2, 4.6, y + down], line, 1.1); });
    }
  };

  function beak(look, y, pose) {
    const smack = pose.lick > 0 ? Math.abs(Math.sin(pose.lick * Math.PI * 3)) * 0.45 : 0;
    const open = pose.eyes === 'yuck' ? 0.35 : Math.max(pose.mouth, smack);
    const wide = look.bill ? 14 : 7.5;
    const long = look.bill ? 8 : 9;
    if (open > 0.05) {
      shape([-wide * 0.8, y + 4, 0, y + 6 + long * 0.7 + open * 11, wide * 0.8, y + 4], '#e07a10', 2);
      spot(0, y + 5.5 + open * 5, wide * 0.42, 1 + open * 4, '#c0392b');
    }
    if (look.bill) {
      shape([-wide, y + 5, -wide * 0.6, y - 3, 0, y - 3, wide * 0.6, y - 3, wide, y + 5, wide * 0.5, y + 10, 0, y + 9.5, -wide * 0.5, y + 10, -wide, y + 5], look.beak, 2);
      spot(-3, y + 1.4, 1, 0.8, line);
      spot(3, y + 1.4, 1, 0.8, line);
    } else {
      shape([-wide, y + 1, 0, y - 5, wide, y + 1, wide * 0.3, y + 7, 0, y + long, -wide * 0.3, y + 7, -wide, y + 1], look.beak, 2);
    }
    if (look.comb) shape([-3, y + 8, -7, y + 18, 0, y + 17, 7, y + 18, 3, y + 8], look.comb, 1.6);
  }

  // ---- Ears and tails ------------------------------------------------------------------

  const EARS = {
    leaf: function(look, h, side, t) {
      around(side * (h.rx - 5), h.y - h.ry * 0.38, side * (0.12 + Math.sin(t * 1.7) * 0.06), function() {
        shape([0, 6, side * 14, 10, side * 25, -2, side * 13, -12, 0, -5], look.fur);
        shape([side * 4, 3, side * 12, 5, side * 18, -1, side * 11, -7, side * 4, -2], look.earIn, 0);
      });
    },
    point: function(look, h, side, t) {
      around(side * 14, h.y - h.ry + 6, side * (0.18 + Math.sin(t * 2) * 0.05), function() {
        shape([-7, 3, -7, -14, 0, -22, 7, -14, 7, 3], look.fur);
        shape([-3.4, 2, -3.4, -9, 0, -15, 3.4, -9, 3.4, 2], look.earIn, 0);
      });
    },
    fold: function(look, h, side, t) {
      around(side * 19, h.y - h.ry + 7, side * (0.35 + Math.sin(t * 1.6) * 0.05), function() {
        shape([-10, 5, -11, -15, 2, -17, 13, -10, 11, 7], look.fur);
        shape([-6, 4, -3, -4, 3, -5, 9, -1, 8, 9, 2, 8, -6, 4], look.earIn, 1.6);
      });
    },
    droop: function(look, h, side, t) {
      around(side * (h.rx - 6), h.y - 5, side * (0.35 + Math.sin(t * 1.5) * 0.06), function() { blob(side * 11, 2, 12.5, 6.4, look.skin || look.fur); spot(side * 11, 2.6, 7.6, 3, look.earIn); });
    },
    flop: function(look, h, side, t) {
      around(side * (h.rx - 7), h.y - h.ry * 0.72, side * (-0.1 + Math.sin(t * 2) * 0.05), function() {
        shape([-6 * side, 0, side * 6, -11, side * 15, 0, side * 22, 16, side * 13, 31, side * 1, 33, -side * 3, 18, -side * 4, 8, -6 * side, 0], look.earIn);
      });
    },
    cat: function(look, h, side) {
      shape([side * 7, h.y - h.ry + 2, side * 15, h.y - h.ry - 16, side * 24, h.y - h.ry - 17, side * 30, h.y - h.ry - 2, side * 28, h.y - h.ry + 13], look.fur);
      shape([side * 13, h.y - h.ry + 1, side * 18, h.y - h.ry - 9, side * 23, h.y - h.ry - 10, side * 26, h.y - h.ry, side * 25, h.y - h.ry + 9], look.earIn, 0);
    },
    tall: function(look, h, side, t) {
      around(side * 12, h.y - h.ry + 6, side * (0.13 + Math.sin(t * 1.4 + side) * 0.07), function() {
        shape([-8, 4, -13, -22, -1, -38, 12, -22, 8, 4], look.fur);
        shape([-3.6, 0, -7, -20, -0.5, -30, 6.5, -20, 3.8, 0], look.earIn, 0);
      });
    },
    round: function(look, h, side) {
      blob(side * 24, h.y - h.ry + 2, 16, 16, look.fur);
      spot(side * 24, h.y - h.ry + 3, 10.5, 10.5, look.earIn);
    },
    small: function(look, h, side) {
      blob(side * 21, h.y - h.ry + 4, 9.5, 9.5, look.fur);
      spot(side * 21, h.y - h.ry + 5, 5.6, 5.6, look.earIn);
    },
    side: function(look, h, side) {
      blob(side * (h.rx + 2), h.y - 1, 10, 11, look.fur);
      spot(side * (h.rx + 2.5), h.y - 1, 6, 7, look.earIn);
    },
    huge: function(look, h, side, t) {
      around(side * (h.rx - 8), h.y - 8, side * Math.sin(t * 1.8) * 0.13, function() {
        shape([0, -13, side * 18, -27, side * 34, -12, side * 41, 8, side * 28, 24, side * 14, 34, 0, 16], look.fur);
        shape([side * 5, -8, side * 18, -18, side * 28, -7, side * 32, 7, side * 23, 17, side * 14, 24, side * 5, 11], look.earIn, 0);
      });
    }
  };

  const TAILS = {
    tuft: function(look, b, s) {
      rope([b.rx - 4, b.y + 4, b.rx + 14, b.y + 2, b.rx + 15 + s * 5, b.y - 13], look.fur, 3);
      blob(b.rx + 15 + s * 5, b.y - 17, 5, 7, look.tip, s * 0.4);
    },
    hair: function(look, b, s) {
      shape([b.rx - 6, b.y - 8, b.rx + 12, b.y - 18, b.rx + 17 + s * 4, b.y, b.rx + 21 + s * 6, b.y + 14, b.rx + 9 + s * 5, b.y + 20, b.rx + 9, b.y + 6, b.rx - 6, b.y + 3], look.tip);
    },
    curl: function(look, b, s) { rope([b.rx - 3, b.y, b.rx + 10, b.y + 5, b.rx + 11, b.y - 5, b.rx + 9, b.y - 13, b.rx + 3, b.y - 7, b.rx + 4, b.y - 1, b.rx + 15 + s * 2, b.y - 9], look.fur, 2.6); },
    puff: function(look, b) { fluffy(b.rx + 2, b.y + 5, 8, 8, 7, look.tip || look.fur); },
    wag: function(look, b, s) { rope([b.rx - 5, b.y + 4, b.rx + 12, b.y, b.rx + 13 + s * 8, b.y - 18], look.fur, 6); },
    long: function(look, b, s) { rope([b.rx - 6, b.y + 10, b.rx + 18, b.y + 12, b.rx + 16 + s * 4, b.y - 8, b.rx + 13 + s * 4, b.y - 22, b.rx + 23 + s * 6, b.y - 26], look.fur, 6); },
    string: function(look, b, s) { rope([b.rx - 6, b.y + 14, b.rx + 16, b.y + 18, b.rx + 18, b.y + 4, b.rx + 20, b.y - 10, b.rx + 30 + s * 4, b.y - 6], look.tip, 1.8); },
    hook: function(look, b, s) { rope([b.rx - 6, b.y + 10, b.rx + 22, b.y + 14, b.rx + 20 + s * 3, b.y - 10, b.rx + 17 + s * 3, b.y - 28, b.rx + 30 + s * 3, b.y - 27, b.rx + 37 + s * 3, b.y - 23, b.rx + 30 + s * 3, b.y - 17], look.fur, 4.6); },
    bushy: function(look, b, s) {
      const trace = function() {
        c.beginPath();
        c.moveTo(b.rx - 8, b.y + 8);
        c.bezierCurveTo(b.rx + 14, b.y + 24, b.rx + 36 + s * 3, b.y + 4, b.rx + 26 + s * 6, b.y - 24);
        c.bezierCurveTo(b.rx + 14 + s * 4, b.y - 14, b.rx + 6, b.y - 8, b.rx - 8, b.y - 6);
        c.closePath();
      };
      trace();
      c.fillStyle = look.fur;
      c.fill();
      inside(trace, function() { spot(b.rx + 27 + s * 6, b.y - 22, 14, 14, look.tip); });
      trace();
      ink(null);
    },
    plume: function(look, b, s) {
      const x = b.rx;
      shape([x - 8, b.y + 14, x + 26, b.y + 18, x + 25 + s * 2, b.y - 12, x + 24 + s * 3, b.y - 40, x + 6 + s * 3, b.y - 47, x - 4 + s * 3, b.y - 46, x + 2, b.y - 32, x + 12, b.y - 20, x - 2, b.y - 8, x - 8, b.y, x - 8, b.y + 14], look.fur);
      curve([x + 3, b.y + 8, x + 20, b.y + 4, x + 16 + s * 2, b.y - 16, x + 15 + s * 2, b.y - 32, x + 7 + s * 3, b.y - 37], look.tip, 4);
    },
    feathers: function(look, b, s) {
      [0.5, 0.1, -0.3].forEach(function(turn) { around(b.rx - 5, b.y + 2, turn + s * 0.08 - 0.5, function() { blob(10, 0, 12, 5.4, look.tip); }); });
    }
  };

  function marksOnBody(look, b) {
    c.fillStyle = look.mark;
    if (look.marks === 'patches') {
      spot(-b.rx * 0.8, b.y - 6, 11, 13, look.mark, 0.4);
      spot(b.rx * 0.95, b.y + 9, 10, 10, look.mark);
    } else if (look.marks === 'stripes' || look.marks === 'tabby') {
      [-1, 1].forEach(function(side) {
        [-9, 0, 9].forEach(function(down) { shape([side * (b.rx + 2), b.y + down - 3, side * (b.rx - 6), b.y + down - 1, side * (b.rx - 12), b.y + down + 1, side * (b.rx - 6), b.y + down + 3, side * (b.rx + 2), b.y + down + 3], look.mark, 0); });
      });
    } else if (look.marks === 'dots') {
      [[-15, -8], [16, -3], [-18, 8], [12, -14]].forEach(function(p) { spot(p[0], b.y + p[1], 2.8, 2.2, look.mark); });
    }
  }

  function marksOnHead(look, h) {
    if (look.marks === 'patches') {
      spot(-h.rx * 0.62, h.y - 8, 15, 17, look.mark, 0.3);
      spot(h.rx * 0.9, h.y - h.ry * 0.8, 10, 9, look.mark);
    } else if (look.marks === 'blaze') {
      shape([-3.5, h.y - h.ry, 0, h.y - h.ry - 4, 3.5, h.y - h.ry, 4.5, h.y - 4, 7, h.y + 10, 0, h.y + 14, -7, h.y + 10, -4.5, h.y - 4, -3.5, h.y - h.ry], look.mark, 0);
    } else if (look.marks === 'eye') {
      spot(12, h.y - 2, 10.5, 12, look.mark, 0.2);
      spot(0, h.y + h.ry, 14, 18, look.mark);
    } else if (look.marks === 'stripes' || look.marks === 'tabby') {
      [-7, 0, 7].forEach(function(x) { shape([x - 2.6, h.y - h.ry - 2, x, h.y - h.ry + 3, x * 0.7, h.y - h.ry + (x ? 11 : 15), x, h.y - h.ry + 3, x + 2.6, h.y - h.ry - 2], look.mark, 0); });
      [-1, 1].forEach(function(side) {
        [2, 11].forEach(function(down) { shape([side * (h.rx + 2), h.y + down - 3, side * (h.rx - 5), h.y + down - 2, side * (h.rx - 11), h.y + down, side * (h.rx - 5), h.y + down + 2, side * (h.rx + 2), h.y + down + 2], look.mark, 0); });
      });
    }
  }

  // ---- Most of them ---------------------------------------------------------------------------

  function beast(look, pose, baby) {
    const full = pose.belly * 5;
    const b = baby ? { rx: 19, ry: 17, y: -20 } : { rx: 25, ry: 24, y: -27 };
    const size = look.head || [31, 26];
    const h = baby ? { rx: size[0] * 1.02, ry: size[1] * 1.06, y: -57 } : { rx: size[0], ry: size[1], y: -68 };
    const s = Math.sin(pose.t * (pose.eyes === 'happy' ? 9 : 2.6));

    if (look.tail) TAILS[look.tail](look, b, s);
    if (look.shell) {
      blob(0, b.y - 3, b.rx + 13, b.ry + 10, look.shell);
      [[-0.75, -0.3], [0.75, -0.3], [-0.85, 0.35], [0.85, 0.35]].forEach(function(p) { spot(p[0] * (b.rx + 9), b.y - 3 + p[1] * (b.ry + 10), 5, 6, look.shellMark); });
    }

    // Feet first, so the body sits on them.
    [-1, 1].forEach(function(side) {
      const lift = Math.max(0, Math.sin(pose.step + (side > 0 ? Math.PI : 0))) * 7 * pose.walk;
      const swing = pose.held * Math.sin(pose.t * 11 + side) * 0.5;
      const x = side * (b.rx * 0.5);
      around(x, b.y + b.ry - 6, swing, function() {
        const y = -(b.y + b.ry - 6) - 4 - lift + pose.held * 5;
        if (look.flippers) blob(side * 5, y, 12, 4.6, look.feet, side * 0.25);
        else if (look.birdFeet) {
          curve([0, 0, 0, y / 2, 0, y], line, 3.6);
          [-1, 0, 1].forEach(function(toe) { rope([0, y, toe * 3, y + 2, toe * 6, y + 3], look.feet, 1.8); });
        } else if (look.webbed) shape([-3, y - 5, side * 6, y - 5, side * 11, y + 2, side * 4, y + 6, -side * 5, y + 3], look.feet);
        else blob(side * 1.5, y, baby ? 8 : 9.5, baby ? 5.6 : 6.6, look.feet);
      });
    });

    const body = function() { oval(0, b.y, b.rx + full, b.ry + full * 0.4); };
    if (look.wool) fluffy(0, b.y, b.rx + full, b.ry - 1, 11, look.fur);
    else {
      body();
      ink(look.fur, 0);
      inside(body, function() {
        spot(0, b.y + 6, b.rx * (look.face || look.beak ? 0.8 : 0.66) + full, b.ry * 0.92, look.belly);
        marksOnBody(look, b);
        if (look.feathers) [[-7, -6], [7, -6], [0, 1], [-10, 5], [10, 5], [0, 12]].forEach(function(p) { curve([p[0] - 3.4, b.y + p[1], p[0], b.y + p[1] + 5, p[0] + 3.4, b.y + p[1]], look.feathers, 2.2); });
        if (look.shell) [-4, 5].forEach(function(down) { curve([-b.rx, b.y + down, 0, b.y + down + 4, b.rx, b.y + down], look.shellMark, 1.4); });
      });
      body();
      ink(null);
    }

    // Arms, wings or flippers.
    [-1, 1].forEach(function(side) {
      const flap = look.wings ? Math.sin(pose.t * 22) * 0.35 * Math.max(pose.held, pose.arms) : 0;
      const turn = side * -(0.3 + pose.arms * 2.1 + pose.held * 1.1 + Math.sin(pose.step + (side > 0 ? 0 : Math.PI)) * 0.35 * pose.walk + flap);
      around(side * (b.rx - 2), b.y - b.ry * 0.42, turn, function() {
        if (look.wings) shape([side * -4, -5, side * 9, -4, side * 7, 12, side * 5, 24, side * -4, 21, side * -7, 10, side * -4, -5], look.feathers ? look.fur : mixHexColors(look.fur, line, 0.1));
        else if (look.flippers) blob(side * 2, 11, 6, 14, look.feet);
        else blob(0, 9, baby ? 5.4 : 6.4, baby ? 9.5 : 12, look.wool ? look.skin : look.fur);
      });
    });
    if (look.collar) {
      curve([-15, b.y - b.ry + 5, 0, b.y - b.ry + 12, 15, b.y - b.ry + 5], look.collar, 4.6);
      blob(0, b.y - b.ry + 12, 3.6, 3.6, '#ffd54f');
    }

    around(0, h.y + h.ry * 0.8, pose.tilt, function() {
      c.translate(0, -(h.y + h.ry * 0.8));
      headOf(look, pose, baby, h);
    });
  }

  function headOf(look, pose, baby, h) {
    const under = look.ears && look.ears !== 'flop';
    if (look.mane) shape([-16, h.y - h.ry + 4, -31, h.y - 6, -25, h.y + 20, -14, h.y + 26, -10, h.y + 6], look.mane);
    if (look.tufts) [-1, 1].forEach(function(side) { shape([side * 9, h.y - h.ry + 4, side * 17, h.y - h.ry - 4, side * 27, h.y - h.ry - 13, side * 28, h.y - h.ry + 2, side * 27, h.y - h.ry + 14], look.fur); });
    if (look.comb) shape([-10, h.y - h.ry + 6, -15, h.y - h.ry - 8, -7, h.y - h.ry - 6, -3, h.y - h.ry - 17, 2, h.y - h.ry - 7, 10, h.y - h.ry - 14, 9, h.y - h.ry - 4, 14, h.y - h.ry, 9, h.y - h.ry + 6], look.comb);
    if (look.tuft) curve([0, h.y - h.ry + 2, -2, h.y - h.ry - 9, -8, h.y - h.ry - 9], line, 3), curve([0, h.y - h.ry + 2, 1, h.y - h.ry - 10, 8, h.y - h.ry - 11], line, 3);
    if (under) [-1, 1].forEach(function(side) { EARS[look.ears](look, h, side, pose.t); });
    if (look.horns) [-1, 1].forEach(function(side) { shape([side * 9, h.y - h.ry + 3, side * 9, h.y - h.ry - 9, side * 17, h.y - h.ry - 13, side * 20, h.y - h.ry - 4, side * 18, h.y - h.ry + 5], look.horns); });
    if (look.eyesUp) [-1, 1].forEach(function(side) { blob(side * 18, h.y - h.ry + 1, 11.5, 11.5, look.fur); });
    if (pose.puff > 0.02) [-1, 1].forEach(function(side) { blob(side * h.rx * 0.8, h.y + h.ry * 0.4, h.rx * 0.34 * pose.puff, h.ry * 0.38 * pose.puff, look.wool ? look.skin : look.fur); });

    const head = function() { oval(0, h.y, h.rx, h.ry); };
    head();
    ink(look.wool ? look.skin : look.fur, 0);
    inside(head, function() {
      marksOnHead(look, h);
      if (look.cap) spot(0, h.y - h.ry, h.rx * 0.8, h.ry * 0.62, look.cap);
      if (look.cheeks) [-1, 1].forEach(function(side) { spot(side * 19, h.y + 15, 17, 16, look.cheeks); });
      if (look.cheeks) spot(0, h.y + 20, 12, 13, look.cheeks);
      if (look.face) {
        spot(-10, h.y - 2, 13, 14, look.face);
        spot(10, h.y - 2, 13, 14, look.face);
        spot(0, h.y + 11, 21, 15, look.face);
      }
      if (look.eyesUp) spot(0, h.y + 16, 27, 13, look.belly);
    });
    head();
    ink(null);
    if (look.discs) [-1, 1].forEach(function(side) { oval(side * 12, h.y - 1, 13.5, 14); ink(look.discs, 1.6); });
    if (look.wool) fluffy(0, h.y - h.ry + 4, 19, 9.5, 8, look.fur);
    if (look.mane) shape([-9, h.y - h.ry + 1, -5, h.y - h.ry - 12, 3, h.y - h.ry - 9, 11, h.y - h.ry - 7, 9, h.y - h.ry + 6, 4, h.y - h.ry + 16, -2, h.y - h.ry + 17, -9, h.y - h.ry + 10, -9, h.y - h.ry + 1], look.mane);
    if (look.ears === 'flop') [-1, 1].forEach(function(side) { EARS.flop(look, h, side, pose.t); });
    if (look.brow) [-1, 1].forEach(function(side) { curve([side * 16, h.y - 15, side * 21, h.y - 19, side * 28, h.y - 13], look.brow, 3); });

    const r = (look.discs ? 6 : 4.5) * (baby ? 1.24 : 1);
    const apart = look.discs ? 12 : look.muzzle === 'long' ? 13 : 12.5;
    const eyeY = look.eyesUp ? h.y - h.ry : h.y - (look.muzzle === 'long' ? 8 : 2);
    [-1, 1].forEach(function(side) {
      if (look.eyesUp) eye(side * 18, eyeY, r * 1.15, pose, false);
      else eye(side * apart, eyeY, r, pose, look.eyeWhite);
    });
    const blush = look.wool && !baby ? 'rgba(255, 170, 170, 0.35)' : 'rgba(255, 110, 130, 0.38)';
    const flush = 1 + pose.puff * 0.8;
    [-1, 1].forEach(function(side) { spot(side * (look.eyesUp ? 25 : 21), h.y + (look.eyesUp ? 4 : 8), 5 * flush, 3.2 * flush, blush); });
    if (look.beak) beak(look, h.y + 3, pose);
    else if (look.wideMouth) mouth(0, h.y + 6, 15, pose);
    else MUZZLES[look.muzzle || 'none'](look, h.y + 3, pose);
    if (pose.hat) putHat(pose.hat, look.eyesUp ? 0 : h.rx * 0.2, h.y - h.ry * (look.eyesUp ? 0.94 : 0.9), h.rx * (look.eyesUp ? 0.78 : 1.02), look.eyesUp ? 0.04 : 0.2);
  }

  // ---- The ones with a shape of their own --------------------------------------------------------

  // Where a hat sits on each of them: x, y, how wide and how tilted.
  const OWN_HATS = {
    whale: [-20, -65, 30, -0.12], fish: [-20, -60, 26, -0.3], octopus: [0, -95, 36, 0.05], crab: [0, -46, 17, 0.05],
    tadpole: [-14, -49, 32, -0.08], butterfly: [0, -77, 24, 0], caterpillar: [-18, -50, 32, 0]
  };

  function putHat(hat, x, y, wide, tilt) {
    around(x, y, tilt, function() {
      c.scale(wide, wide);
      hat(c);
    });
  }

  const OWN = {
    whale: function(look, pose) {
      const s = Math.sin(pose.t * 2.4 + pose.step);
      around(36, -34, s * 0.16, function() {
        shape([-10, 14, 10, 6, 14, -14, 4, -30, 14, -34, 22, -32, 21, -20, 30, -30, 38, -26, 36, -12, 22, -6, 16, 16, -8, 26], look.fur);
      });
      const body = function() {
        c.beginPath();
        c.moveTo(-46, -36);
        c.bezierCurveTo(-46, -76, 6, -82, 32, -52);
        c.bezierCurveTo(44, -38, 40, -6, 0, -3);
        c.bezierCurveTo(-32, -2, -46, -12, -46, -36);
        c.closePath();
      };
      body();
      ink(look.fur, 0);
      inside(body, function() {
        spot(-12, 3, 42, 21, look.belly);
        [-4, 4, 12].forEach(function(d) { curve([-46, -16 + d, -20, -6 + d, 16, -14 + d], mixHexColors(look.belly, look.line, 0.25), 1.4); });
      });
      body();
      ink(null);
      around(4, -20, 0.5 + s * 0.25 + pose.arms * -1.4, function() { shape([-8, 0, -6, 18, 8, 22, 12, 10, 8, -2], look.fur); });
      if (pose.eyes === 'happy' || Math.sin(pose.t * 0.9) > 0.5) {
        [-1, 0, 1].forEach(function(side) { curve([-14, -72, -14 + side * 4, -92, -14 + side * 13, -88 - (side ? 0 : 8) + s * 2], '#7ecbf5', 4); });
      }
      eye(-30, -40, 4.6, pose);
      eye(-8, -42, 4.6, pose);
      spot(-37, -31, 4.6, 3, 'rgba(255, 110, 130, 0.38)');
      spot(0, -33, 4.6, 3, 'rgba(255, 110, 130, 0.38)');
      mouth(-19, -33, 9, pose);
    },
    fish: function(look, pose) {
      const s = Math.sin(pose.t * 5 + pose.step);
      around(28, -38, s * 0.3, function() { shape([-4, 0, 10, -24, 24, -22, 20, -2, 24, 20, 10, 24, -4, 4], look.fur); });
      shape([-10, -62, 0, -82, 18, -72, 18, -62, 14, -56], look.fur);
      const body = function() { oval(-4, -38, 36, 27); };
      body();
      ink(look.fur, 0);
      inside(body, function() {
        [-13, 15].forEach(function(x) {
          shape([x - 6, -70, x - 11, -38, x - 6, -8, x + 6, -8, x + 6, -8, x + 1, -38, x + 6, -70], look.line, 0);
          shape([x - 4, -70, x - 8, -38, x - 4, -8, x + 4, -8, x + 4, -8, x - 1, -38, x + 4, -70], look.belly, 0);
        });
      });
      body();
      ink(null);
      around(2, -30, 0.7 + s * 0.4, function() { blob(7, 4, 10, 6, look.fur); });
      eye(-25, -45, 5.4, pose, true);
      mouth(-32, -30, 4.6, pose);
      spot(-20, -32, 4, 2.6, 'rgba(255, 110, 130, 0.45)');
    },
    octopus: function(look, pose) {
      [-3, -2, -1, 1, 2, 3].forEach(function(i) {
        const s = Math.sin(pose.t * 3 + i * 1.3 + pose.step) * 5;
        const lift = pose.arms * 34;
        rope([i * 7, -34, i * 10, -14 - lift * 0.4, i * 13 + s, -5 - lift, i * 15 + s, -1 - lift, i * 17 + s * 1.4, -9 - lift], look.fur, 8);
      });
      c.beginPath();
      c.moveTo(-26, -34);
      c.bezierCurveTo(-46, -62, -34, -100, 0, -100);
      c.bezierCurveTo(34, -100, 46, -62, 26, -34);
      c.quadraticCurveTo(0, -20, -26, -34);
      c.closePath();
      ink(look.fur);
      spot(-13, -86, 6, 3.6, 'rgba(255, 255, 255, 0.5)', -0.5);
      [[20, -84, 4], [27, -72, 3], [12, -92, 2.6]].forEach(function(p) { spot(p[0], p[1], p[2], p[2], look.belly); });
      eye(-12, -56, 5.4, pose, true);
      eye(12, -56, 5.4, pose, true);
      [-1, 1].forEach(function(side) { spot(side * 22, -46, 5, 3.2, 'rgba(255, 110, 130, 0.5)'); });
      mouth(0, -45, 7, pose);
    },
    crab: function(look, pose) {
      const s = Math.sin(pose.t * 3 + pose.step);
      [-1, 1].forEach(function(side) {
        [0, 1, 2].forEach(function(i) {
          const lift = Math.max(0, Math.sin(pose.step * 1.5 + i * 2 + side)) * 5 * pose.walk;
          rope([side * (20 + i * 3), -22 + i * 3, side * (36 + i * 2), -28 + i * 9 - lift, side * (38 + i), -4 + i * 1.5 - lift], look.fur, 3.4);
        });
        around(side * 28, -36, side * (-0.2 - pose.arms * 0.6 + s * 0.1), function() {
          rope([0, 0, side * 10, -4, side * 13, -16], look.fur, 4.6);
          around(side * 14, -26, side * 0.3, function() {
            blob(0, 0, 11, 13, look.fur);
            const snap = 0.25 + Math.max(0, Math.sin(pose.t * 4)) * 0.3;
            shape([0, 2, -5 - snap * 4, -8, -3 - snap * 6, -16, 3 + snap * 6, -16, 3 + snap * 6, -16, 5 + snap * 4, -8, 0, 2], look.belly, 1.8);
          });
        });
        rope([side * 9, -44, side * 9, -52, side * 11, -57], look.fur, 3);
      });
      blob(0, -28, 33, 21, look.fur);
      [[-16, -38, 3], [-8, -42, 2], [17, -36, 3.4]].forEach(function(p) { spot(p[0], p[1], p[2], p[2] * 0.7, look.belly); });
      [-1, 1].forEach(function(side) {
        blob(side * 11, -62, 8, 8, '#ffffff');
        eye(side * 11, -62, 4.4, pose);
        spot(side * 20, -24, 5, 3, 'rgba(255, 190, 180, 0.7)');
      });
      mouth(0, -26, 8, pose);
    },
    tadpole: function(look, pose) {
      const s = Math.sin(pose.t * 6 + pose.step);
      shape([12, -34, 34, -40 + s * 6, 50, -28 + s * 12, 58, -24 + s * 12, 50, -20 + s * 12, 34, -14 + s * 6, 12, -14], look.fur);
      blob(-10, -28, 28, 24, look.fur);
      spot(-14, -17, 19, 11, look.belly);
      eye(-23, -33, 5.8, pose, true);
      eye(-3, -33, 5.8, pose, true);
      spot(-31, -23, 4, 2.6, 'rgba(255, 110, 130, 0.4)');
      spot(6, -23, 4, 2.6, 'rgba(255, 110, 130, 0.4)');
      mouth(-13, -23, 6, pose);
    },
    butterfly: function(look, pose) {
      const flap = 1.06 + 0.24 * Math.sin(pose.t * (pose.held || pose.walk ? 16 : 5));
      [-1, 1].forEach(function(side) {
        c.save();
        c.scale(flap, 1);
        shape([side * 3, -46, side * 6, -96, side * 34, -96, side * 60, -94, side * 54, -66, side * 48, -44, side * 26, -40, side * 12, -38, side * 3, -44], look.fur);
        shape([side * 3, -42, side * 26, -48, side * 40, -34, side * 50, -14, side * 32, -5, side * 14, 0, side * 3, -30], look.belly);
        spot(side * 35, -72, 9.5, 9.5, '#fff3a8');
        spot(side * 35, -72, 4.6, 4.6, '#ffffff');
        spot(side * 27, -24, 6, 6, '#ffffff');
        c.restore();
        curve([side * 4, -78, side * 6, -94, side * 15, -96], line, 2.2);
        blob(side * 15, -96, 2.6, 2.6, look.line);
      });
      blob(0, -34, 8, 22, '#8d5a77');
      [-40, -30, -20].forEach(function(y) { curve([-7, y, 0, y + 3, 7, y], line, 1.4); });
      blob(0, -66, 15, 14, '#ffe0c7');
      eye(-6, -68, 3.6, pose);
      eye(6, -68, 3.6, pose);
      mouth(0, -61, 4.6, pose);
    },
    caterpillar: function(look, pose) {
      [3, 2, 1].forEach(function(i) {
        const lift = Math.max(0, Math.sin(pose.t * 3 - i * 0.9 + pose.step)) * 7;
        [-4, 4].forEach(function(x) { blob(8 + i * 17 - 22 + x, -3 - lift * 0.4, 3.2, 3.6, '#ff9f43'); });
        blob(8 + i * 17 - 22, -17 - lift, 14, 14, i % 2 ? look.belly : look.fur);
      });
      [-1, 1].forEach(function(side) {
        curve([-18 + side * 5, -50, -18 + side * 7, -62, -18 + side * 14, -64], line, 2.2);
        blob(-18 + side * 14, -64, 3.4, 3.4, '#ff7aa8');
      });
      blob(-18, -31, 24, 22, look.fur);
      eye(-27, -34, 5.4, pose);
      eye(-9, -34, 5.4, pose);
      spot(-35, -25, 4.4, 2.8, 'rgba(255, 110, 130, 0.45)');
      spot(-1, -25, 4.4, 2.8, 'rgba(255, 110, 130, 0.45)');
      mouth(-18, -25, 6.5, pose);
    }
  };

  const REST = { t: 0, step: 0, walk: 0, look: [0, 0], mouth: 0, eyes: 'open', blink: false, arms: 0, tilt: 0, belly: 0, puff: 0, lick: 0, held: 0 };
  const looks = {};

  return function(ctx, key, pose, baby) {
    const name = key + (baby ? '-baby' : '');
    if (!looks[name]) looks[name] = Object.assign({}, CRITTERS[key], baby ? CRITTERS[key].baby : null);
    const look = looks[name];
    const now = Object.assign({}, REST, pose);
    c = ctx;
    line = look.line;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (look.draw) {
      OWN[look.draw](look, now, baby);
      const at = OWN_HATS[look.draw];
      if (now.hat && at) putHat(now.hat, at[0], at[1], at[2], at[3]);
    } else {
      beast(look, now, baby);
    }
    c.restore();
  };
})();
