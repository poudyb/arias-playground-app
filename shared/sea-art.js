// The fish and the other things in the sea, drawn from scratch every frame so
// they can bend, blink and open their mouths.

const SEA_INK = '#263238';

// Each kind's body is one long from nose to tail. `up` and `down` are how far it
// reaches above and below its middle, `at` moves its widest place (smaller is
// nearer the nose) and `full` rounds it out (smaller is rounder).
const FISH_SHAPES = {
  round: { up: 0.27, down: 0.26, at: 0.76, full: 0.62, back: [0.28, 0.8, 0.13], belly: [0.5, 0.8, 0.09], tail: [0.27, 0.23, 0.1], eye: 0.058 },
  long: { up: 0.15, down: 0.15, at: 0.78, full: 0.5, back: [0.3, 0.92, 0.08], belly: [0.45, 0.92, 0.07], tail: [0.2, 0.18, 0.05], eye: 0.046 },
  tall: { up: 0.35, down: 0.34, at: 0.8, full: 0.86, back: [0.36, 0.86, 0.3], belly: [0.42, 0.86, 0.28], tail: [0.22, 0.22, 0.03], eye: 0.056 },
  puffer: { up: 0.35, down: 0.37, at: 0.8, full: 0.52, back: [0.62, 0.86, 0.09], belly: [0.7, 0.88, 0.07], tail: [0.17, 0.14, 0.02], eye: 0.07, spikes: true },
  shark: { up: 0.19, down: 0.16, at: 0.64, full: 0.68, back: [0.36, 0.62, 0.17], belly: [0.62, 0.78, 0.06], tail: [0.21, 0.23, 0.06], eye: 0.044, sharp: true }
};
const FISH_STEPS = 20;

const bodyCurves = new Map(Object.values(FISH_SHAPES).map(function(shape) { return [shape, new Map()]; }));

function bodyCurve(shape, s) {
  const known = bodyCurves.get(shape);
  let half = known.get(s);
  if (half === undefined) {
    half = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(Math.max(0, s) * 0.95, shape.at))), shape.full);
    known.set(s, half);
  }
  return half;
}

function bodyHalf(shape, side, s) {
  return (side < 0 ? shape.up : shape.down) * bodyCurve(shape, s);
}

function shade(color, by) {
  return mixHexColors(color, by < 0 ? '#10203a' : '#ffffff', Math.abs(by));
}

// `pose`: x, y, long (px from nose to the root of its tail), face (1 right, -1
// left, between while it turns), tilt, clock, wag (how hard it swims), and
// mouth, blink and happy from 0 to 1. `hat` draws one, its brim 1 wide.
function drawFish(ctx, look, pose) {
  const shape = FISH_SHAPES[look.kind];
  const fill = fishFill(look);
  const fin = shade(fill, -0.2);
  const wag = pose.wag == null ? 1 : Math.min(1.35, pose.wag);
  const sway = function(s) { return wag * (0.008 + 0.075 * s * s) * Math.sin(pose.clock * 7 - s * 3.3); };
  const at = function(s, v) {
    // v runs from -1 on its back to 1 on its belly.
    return [0.5 - s, v * bodyHalf(shape, v, s) + sway(s)];
  };
  const face = Math.abs(pose.face) < 0.12 ? (pose.face < 0 ? -0.12 : 0.12) : pose.face;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.tilt || 0);
  ctx.scale(face * pose.long, pose.long);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = SEA_INK;
  const ink = Math.max(0.018, 1.6 / pose.long);
  ctx.lineWidth = ink;

  drawTail(ctx, shape, fin, sway, ink);
  drawFin(ctx, at, shape.back, -1, fin, shape.sharp, pose.clock);
  drawFin(ctx, at, shape.belly, 1, fin, shape.sharp, pose.clock + 1);
  if (shape.spikes) {
    ctx.beginPath();
    for (let i = 1; i < 12; i++) {
      [-1, 1].forEach(function(side) {
        const a = at(i / 13, side);
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(a[0] - 0.02 + Math.cos(i) * 0.01, a[1] + side * 0.055);
      });
    }
    ctx.stroke();
  }

  const body = new Path2D();
  // Points bunch up at the nose, where the outline turns quickest.
  for (let i = 0; i <= FISH_STEPS; i++) {
    const p = at(Math.pow(i / FISH_STEPS, 1.7), -1);
    body[i ? 'lineTo' : 'moveTo'](p[0], p[1]);
  }
  for (let i = FISH_STEPS; i > 0; i--) {
    const p = at(Math.pow(i / FISH_STEPS, 1.7), 1);
    body.lineTo(p[0], p[1]);
  }
  body.closePath();
  ctx.fillStyle = fill;
  ctx.fill(body);
  // A paler belly and a shine along its back.
  ctx.fillStyle = shade(fill, 0.42);
  ctx.beginPath();
  for (let i = 0; i <= FISH_STEPS; i++) {
    const p = at(i / FISH_STEPS, 0.48 + Math.sin(i / FISH_STEPS * Math.PI) * 0.08);
    ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]);
  }
  for (let i = FISH_STEPS; i >= 0; i--) {
    const p = at(Math.pow(i / FISH_STEPS, 1.7), 1);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.fill();
  drawPattern(ctx, look, at, fill);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 0.032;
  ctx.beginPath();
  for (let i = 4; i <= 11; i++) {
    const p = at(i / FISH_STEPS, -0.76);
    ctx[i > 4 ? 'lineTo' : 'moveTo'](p[0], p[1]);
  }
  ctx.stroke();
  ctx.strokeStyle = SEA_INK;
  ctx.lineWidth = ink;
  ctx.stroke(body);

  drawFishFace(ctx, shape, at, pose, ink);
  if (pose.hat) {
    const top = at(0.2, -0.86);
    ctx.save();
    ctx.translate(top[0], top[1]);
    ctx.rotate(0.3);
    ctx.scale(0.24, 0.24);
    pose.hat(ctx);
    ctx.restore();
  }

  // The near fin paddles over everything.
  const root = at(0.44, 0.3);
  ctx.save();
  ctx.translate(root[0], root[1]);
  ctx.rotate(0.5 + Math.sin(pose.clock * 5) * 0.4 * (0.4 + wag * 0.6));
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(0, -0.03);
  ctx.quadraticCurveTo(-0.13, -0.07, -0.17, 0.02);
  ctx.quadraticCurveTo(-0.1, 0.09, 0, 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawTail(ctx, shape, fin, sway, ink) {
  const long = shape.tail[0];
  const tall = shape.tail[1];
  const notch = shape.tail[2];
  const bend = sway(1.25) * 1.15;
  const y = sway(1);
  const root = bodyHalf(shape, -1, 1) * 0.8;
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-0.46, y - root);
  ctx.quadraticCurveTo(-0.5 - long * 0.4, y - tall * (shape.sharp ? 0.65 : 0.9), -0.5 - long, bend - tall);
  ctx.quadraticCurveTo(-0.5 - long + notch * 0.7, bend - tall * 0.4, -0.5 - long + notch, bend);
  ctx.quadraticCurveTo(-0.5 - long + notch * 0.7, bend + tall * 0.4, -0.5 - long, bend + tall * (shape.sharp ? 0.8 : 1));
  ctx.quadraticCurveTo(-0.5 - long * 0.4, y + tall * (shape.sharp ? 0.65 : 0.9), -0.46, y + root);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = ink * 0.6;
  ctx.beginPath();
  [-0.5, 0, 0.5].forEach(function(k) {
    ctx.moveTo(-0.5 - long * 0.25, y + k * tall * 0.35);
    ctx.lineTo(-0.5 - long * 0.62, (y + bend) / 2 + k * tall * 0.8);
  });
  ctx.stroke();
  ctx.lineWidth = ink;
}

function drawFin(ctx, at, fin, side, color, sharp, clock) {
  const a = at(fin[0], side * 0.8);
  const b = at(fin[1], side * 0.8);
  const c = at(sharp ? fin[1] - 0.04 : (fin[0] + fin[1] * 2) / 3, side);
  const lean = Math.sin(clock * 3.4) * 0.018;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo((a[0] + c[0]) / 2 + 0.02, c[1] + side * fin[2] * (sharp ? 0.5 : 1.05), c[0] - 0.04 + lean, c[1] + side * fin[2]);
  ctx.quadraticCurveTo(b[0] + 0.03, c[1] + side * fin[2] * 0.4, b[0], b[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawPattern(ctx, look, at, fill) {
  // Pale marks, but dark ones on yellow, where pale would not show.
  const color = look.color === 'yellow' ? '#8d5a1b' : shade(fill, 0.78);
  ctx.fillStyle = color;
  if (look.pattern === 'stripes') {
    [0.36, 0.55, 0.74, 0.9].forEach(function(s, i) {
      const half = 0.042 - i * 0.006;
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) {
        const v = -1 + k * 0.25;
        const p = at(s - half + 0.03 * v * v, v);
        ctx[k ? 'lineTo' : 'moveTo'](p[0], p[1]);
      }
      for (let k = 8; k >= 0; k--) {
        const v = -1 + k * 0.25;
        const p = at(s + half + 0.03 * v * v, v);
        ctx.lineTo(p[0], p[1]);
      }
      ctx.fill();
    });
  } else if (look.pattern === 'spots' || look.pattern === 'stars') {
    [[0.37, -0.5, 1], [0.5, 0.05, 0.95], [0.53, -0.72, 0.75], [0.67, -0.3, 0.9], [0.63, 0.5, 0.75], [0.82, 0.12, 0.7], [0.4, 0.68, 0.7], [0.8, -0.65, 0.5]].forEach(function(spot) {
      const p = at(spot[0], spot[1]);
      const r = 0.045 * spot[2] * (look.kind === 'long' || look.kind === 'shark' ? 0.72 : 1.05);
      if (look.pattern === 'spots') {
        ctx.beginPath();
        ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = k * Math.PI / 5 - Math.PI / 2;
        const d = (k % 2 ? 0.55 : 1.35) * r;
        ctx.lineTo(p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d);
      }
      ctx.fill();
    });
  }
}

function drawFishFace(ctx, shape, at, pose, ink) {
  const r = shape.eye;
  const eye = at(0.2, -0.3);
  const mouth = pose.mouth || 0;
  ctx.fillStyle = 'rgba(255, 138, 128, 0.7)';
  const cheek = at(0.27, 0.36);
  ctx.beginPath();
  ctx.ellipse(cheek[0], cheek[1], r * 0.75, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = SEA_INK;
  if (pose.happy || pose.blink) {
    ctx.lineWidth = ink * 1.5;
    ctx.beginPath();
    ctx.arc(eye[0], eye[1] + (pose.happy ? r * 0.35 : -r * 0.2), r * 0.8, pose.happy ? Math.PI * 1.1 : Math.PI * 0.1, pose.happy ? Math.PI * 1.9 : Math.PI * 0.9);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = ink * 0.8;
    ctx.beginPath();
    ctx.arc(eye[0], eye[1], r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = SEA_INK;
    ctx.beginPath();
    ctx.arc(eye[0] + r * 0.28, eye[1], r * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eye[0] + r * 0.45, eye[1] - r * 0.25, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = ink;
  if (mouth > 0.05) {
    const lip = at(0.045, 0.15);
    ctx.fillStyle = '#7f1d2d';
    ctx.beginPath();
    ctx.ellipse(lip[0], lip[1], 0.035 + mouth * 0.012, 0.02 + mouth * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    const a = at(0.045, 0.35);
    const b = at(0.15, 0.62);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(a[0] - 0.03, b[1] + 0.02, b[0], b[1] - 0.02);
    ctx.stroke();
  }
}

// ---- Other finds -----------------------------------------------------------------

// Drawn on a board of 100 by 100 round (50, 50). `lives` is where: on the sand,
// or drifting about. `back` ones go back in the sea; nobody keeps a crab.
const SEA_FINDS = [
  {
    key: 'crab', say: 'crab', lives: 'sand', sound: 'boing',
    parts: [
      { d: 'M26 62 L10 70 L6 82 M30 70 L18 82 L16 92 M74 62 L90 70 L94 82 M70 70 L82 82 L84 92', line: '#c62828', w: 5 },
      { d: 'M24 52 C14 50 10 40 14 32 M76 52 C86 50 90 40 86 32', line: '#c62828', w: 6 },
      { d: 'M14 34 C2 30 2 12 14 8 C12 16 16 20 22 14 C28 24 24 34 14 34 Z M86 34 C98 30 98 12 86 8 C88 16 84 20 78 14 C72 24 76 34 86 34 Z', fill: '#ef5350', line: SEA_INK, w: 2 },
      { d: 'M40 44 L38 28 M60 44 L62 28', line: SEA_INK, w: 2.6 },
      { d: 'O50 60 30 21', fill: '#ef5350', line: SEA_INK, w: 2.4 },
      { d: 'O38 26 7 7 O62 26 7 7', fill: '#ffffff', line: SEA_INK, w: 2 },
      { d: 'O39 27 3.6 3.6 O61 27 3.6 3.6', fill: SEA_INK },
      { d: 'M41 62 C45 69 55 69 59 62', line: SEA_INK, w: 2.4 },
      { d: 'O31 62 4.4 3 O69 62 4.4 3', fill: '#ffab91' }
    ]
  },
  {
    key: 'starfish', say: 'starfish', lives: 'sand', sound: 'twinkle',
    parts: [
      { d: 'M50 6 C56 18 58 32 64 36 C72 38 84 36 95 38 C88 48 76 54 73 62 C73 72 78 84 78 94 C68 90 58 80 50 80 C42 80 32 90 22 94 C22 84 27 72 27 62 C24 54 12 48 5 38 C16 36 28 38 36 36 C42 32 44 18 50 6 Z', fill: '#ff9800', line: SEA_INK, w: 2.4 },
      { d: 'O50 20 2.6 2.6 O50 30 3 3 O80 43 2.6 2.6 O70 46 3 3 O20 43 2.6 2.6 O30 46 3 3 O68 80 2.6 2.6 O63 71 3 3 O32 80 2.6 2.6 O37 71 3 3', fill: '#ffe0b2' },
      { d: 'O43 48 4.6 4.6 O57 48 4.6 4.6', fill: '#ffffff', line: SEA_INK, w: 1.6 },
      { d: 'O43.6 48.6 2.4 2.4 O57.6 48.6 2.4 2.4', fill: SEA_INK },
      { d: 'M44 58 C47 63 53 63 56 58', line: SEA_INK, w: 2.2 }
    ]
  },
  {
    key: 'boot', say: 'boot', lives: 'sand', sound: 'horn',
    parts: [
      { d: 'M28 10 L62 10 L61 52 C68 58 88 58 92 70 L92 84 L26 84 Z', fill: '#8d6e63', line: SEA_INK, w: 2.6 },
      { d: 'M25 8 L65 8 L65 20 L25 20 Z', fill: '#bcaaa4', line: SEA_INK, w: 2.2 },
      { d: 'M24 84 L93 84 L93 92 L56 92 L52 88 L46 92 L24 92 Z', fill: '#4e342e', line: SEA_INK, w: 2.2 },
      { d: 'M48 30 L62 33 M48 38 L62 41 M50 46 L63 49', line: '#ffe0b2', w: 3 },
      { d: 'M74 60 C78 66 78 74 76 80', line: '#6d4c41', w: 2.4 }
    ]
  },
  {
    key: 'chest', say: 'treasure', lives: 'sand', sound: 'twinkle', opens: true,
    parts: [
      { d: 'M12 48 L88 48 L88 88 L12 88 Z', fill: '#a1662f', line: SEA_INK, w: 2.6 },
      { d: 'M12 48 C12 22 88 22 88 48 Z', fill: '#bf7a3a', line: SEA_INK, w: 2.6, closed: true },
      { d: 'M24 31 L24 88 M76 31 L76 88', line: '#ffca28', w: 5, closed: true },
      { d: 'M12 48 L88 48', line: '#ffca28', w: 5 },
      { d: 'M42 42 L58 42 L58 60 L42 60 Z', fill: '#ffca28', line: SEA_INK, w: 2, closed: true },
      { d: 'O50 50 2.6 2.6 M50 51 L50 56', fill: SEA_INK, line: SEA_INK, w: 1.8, closed: true },
      { d: 'M12 44 C10 14 26 2 50 2 C74 2 90 14 88 44 L80 44 C80 24 68 14 50 14 C32 14 20 24 20 44 Z', fill: '#bf7a3a', line: SEA_INK, w: 2.4, open: true },
      { d: 'M20 46 C20 24 32 13 50 13 C68 13 80 24 80 46 Z', fill: '#4e342e', open: true },
      { d: 'M14 48 C20 34 30 40 36 33 C44 26 52 36 60 31 C68 28 76 38 86 48 Z', fill: '#ffd54f', line: '#f57f17', w: 2, open: true },
      { d: 'O32 42 5 5 O50 38 5.4 5.4 O66 41 5 5', fill: '#ffecb3', line: '#f57f17', w: 1.6, open: true },
      { d: 'M42 30 L49 20 L56 30 L49 38 Z', fill: '#ec407a', line: SEA_INK, w: 1.6, open: true },
      { d: 'O70 32 5 5', fill: '#29b6f6', line: SEA_INK, w: 1.6, open: true },
      { d: 'M24 48 L24 88 M76 48 L76 88', line: '#ffca28', w: 5, open: true }
    ]
  },
  {
    key: 'clam', say: 'pearl', lives: 'sand', sound: 'twinkle', opens: true,
    parts: [
      { d: 'M10 58 C10 84 90 84 90 58 Z', fill: '#f48fb1', line: SEA_INK, w: 2.4 },
      { d: 'M28 62 L36 76 M50 62 L50 78 M72 62 L64 76', line: '#c2185b', w: 2 },
      { d: 'M10 58 C8 30 26 22 50 22 C74 22 92 30 90 58 C80 64 70 56 60 62 C54 56 46 56 40 62 C30 56 20 64 10 58 Z', fill: '#f8bbd0', line: SEA_INK, w: 2.4, closed: true },
      { d: 'M50 26 L50 54 M34 28 L28 54 M66 28 L72 54', line: '#ec407a', w: 2, closed: true },
      { d: 'M10 52 C4 22 26 4 50 4 C74 4 96 22 90 52 C76 44 24 44 10 52 Z', fill: '#f8bbd0', line: SEA_INK, w: 2.4, open: true },
      { d: 'M10 52 C24 43 76 43 90 52 L90 60 L10 60 Z', fill: '#ad1457', line: SEA_INK, w: 1.8, open: true },
      { d: 'M50 8 L50 42 M34 10 L26 42 M66 10 L74 42', line: '#ec407a', w: 2, open: true },
      { d: 'O50 56 12 12', fill: '#ffffff', line: '#90a4ae', w: 2, open: true },
      { d: 'O46 52 3.4 3', fill: '#e1f5fe', open: true }
    ]
  },
  {
    key: 'jellyfish', say: 'jellyfish', lives: 'drift', sound: 'boing', wobbles: true,
    parts: [
      { d: 'M28 50 C22 62 34 70 27 82 C24 88 28 92 28 96 M42 52 C36 66 48 74 41 88 M58 52 C64 66 52 74 59 88 M72 50 C78 62 66 70 73 82 C76 88 72 92 72 96', line: '#ce93d8', w: 5 },
      { d: 'M14 50 C10 18 34 6 50 6 C66 6 90 18 86 50 C80 58 74 46 68 53 C62 60 56 48 50 54 C44 48 38 60 32 53 C26 46 20 58 14 50 Z', fill: '#e1bee7', line: SEA_INK, w: 2.4 },
      { d: 'M24 28 C28 18 36 14 42 14', line: '#ffffff', w: 4 },
      { d: 'O40 34 5.4 5.4 O60 34 5.4 5.4', fill: '#ffffff', line: SEA_INK, w: 1.8 },
      { d: 'O41 35 2.8 2.8 O61 35 2.8 2.8', fill: SEA_INK },
      { d: 'M45 42 C48 46 52 46 55 42', line: SEA_INK, w: 2.2 },
      { d: 'O32 41 4 2.8 O68 41 4 2.8', fill: '#f48fb1' }
    ]
  },
  {
    key: 'seahorse', say: 'seahorse', lives: 'drift', sound: 'boing',
    parts: [
      { d: 'M38 40 C26 40 22 50 28 58 C34 58 38 54 40 50 Z', fill: '#ffb300', line: SEA_INK, w: 2 },
      { d: 'M46 10 C58 4 72 12 70 26 C78 26 88 30 92 35 C88 42 76 40 68 38 C64 42 66 50 66 58 C64 74 48 74 44 84 C42 92 52 96 56 90 C60 94 54 100 46 99 C34 97 32 86 38 76 C44 66 40 58 40 46 C40 34 38 18 46 10 Z', fill: '#ffd54f', line: SEA_INK, w: 2.4 },
      { d: 'M46 10 L40 4 L48 6 L52 0 L55 7', fill: '#ffb300', line: SEA_INK, w: 1.8 },
      { d: 'M46 48 L60 50 M46 56 L62 58 M46 64 L58 66', line: '#ff8f00', w: 2.6 },
      { d: 'O60 22 5.4 5.4', fill: '#ffffff', line: SEA_INK, w: 1.8 },
      { d: 'O61.4 22.6 2.8 2.8', fill: SEA_INK },
      { d: 'O62 33 3.4 2.4', fill: '#ff8a80' }
    ]
  }
];

SEA_FINDS.forEach(function(find) {
  find.parts.forEach(function(part) { part.strokes = pathPoints(part.d); });
});

// `pose`: x, y, size (px across), turn, clock, and open for a chest or a shell.
function drawFind(ctx, find, pose) {
  const squash = find.wobbles ? Math.sin(pose.clock * 3.4) * 0.07 : 0;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.turn || 0);
  ctx.scale(pose.size / 100 * (1 + squash), pose.size / 100 * (1 - squash));
  ctx.translate(-50, -50);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  find.parts.forEach(function(part) {
    if (part.open && !pose.open || part.closed && pose.open) return;
    ctx.beginPath();
    part.strokes.forEach(function(stroke) {
      stroke.points.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
      if (stroke.closed) ctx.closePath();
    });
    if (part.fill) {
      ctx.fillStyle = part.fill;
      ctx.fill();
    }
    if (part.line) {
      ctx.strokeStyle = part.line;
      ctx.lineWidth = part.w;
      ctx.stroke();
    }
  });
  ctx.restore();
}
