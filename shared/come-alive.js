// A finished picture comes alive. Tangrams and Connect the Dots both end this
// way: a scene opens up around the picture, its lines melt away, it opens its
// eyes, and then it does what that thing does. A fish swims off the screen and
// back, a rocket leaves for space, a tree lights up.
//
// A figure is drawn in its own units (y down):
//   { name, act, place, faces, sound, box: {x, y, w, h},
//     parts: [{ d | points, fill, coat, on, detail, front, line, w }],
//     bones: [{ at, on, swing, hz, phase, dir, reach, kind }],
//     eyes: [{ at, r, on }] }
// `d` is an SVG path (M L C Q Z, all absolute, plus "O cx cy rx ry" for an oval).
// A bone moves the parts whose `on` it names, or all of them. With `dir` and
// `reach` it bends them instead: points further along `dir` turn more, which is
// how a fish's tail sweeps and a neck sways. `box` [x0, y0, x1, y1] keeps a bone
// to one corner of the drawing, for a leg that is part of a longer line.
// A `late` part isn't on the board: it grows in as the picture wakes.

const ALIVE_MELT_SECONDS = 0.9;
const ALIVE_ACT_SECONDS = {
  swim: 5, fly: 5.3, flutter: 6, hop: 5, walk: 5.4, sail: 5.6, drive: 5, launch: 5.6, float: 6, dance: 6, cozy: 4, sparkle: 4
};
const ALIVE_REST_SECONDS = 2;
const ALIVE_NOISE_AT = { cat: 0.82, dog: 0.88, duck: 1.62 };
const ALIVE_OPEN_SECONDS = 1;
const ALIVE_INK = '#37474f';
const TRICK_BITS = ['bigbubble', 'goldstar', 'mini', 'ring', 'egg', 'ink', 'snow', 'ball', 'drop'];
const ALIVE_EYE_INK = '#263238';

function aliveEase(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

// Past the end and back, for things that pop into place.
function alivePop(t) {
  const c = Math.max(0, Math.min(1, t)) - 1;
  return c * c * (2.7 * c + 1.7) + 1;
}

function mixHexColors(a, b, t) {
  const from = parseInt(a.slice(1), 16);
  const to = parseInt(b.slice(1), 16);
  const at = function(shift) {
    const x = (from >> shift) & 255;
    return Math.round(x + (((to >> shift) & 255) - x) * t);
  };
  return 'rgb(' + at(16) + ',' + at(8) + ',' + at(0) + ')';
}

// An SVG path as lists of points, one list per stroke, close enough together to bend.
function pathPoints(d, curveSteps) {
  const bends = curveSteps || 12;
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+/g) || [];
  const strokes = [];
  let i = 0;
  let command = '';
  let stroke = null;
  const next = function() { return Number(tokens[i++]); };
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) command = tokens[i++];
    const from = stroke && stroke.points[stroke.points.length - 1];
    if (command === 'M') {
      stroke = { points: [[next(), next()]], closed: false };
      strokes.push(stroke);
      command = 'L';
    } else if (command === 'L') {
      const to = [next(), next()];
      const steps = 4;
      for (let k = 1; k <= steps; k++) {
        stroke.points.push([from[0] + (to[0] - from[0]) * k / steps, from[1] + (to[1] - from[1]) * k / steps]);
      }
    } else if (command === 'C' || command === 'Q') {
      const p = [from];
      for (let k = 0; k < (command === 'C' ? 3 : 2); k++) p.push([next(), next()]);
      for (let k = 1; k <= bends; k++) stroke.points.push(curvePoint(p, k / bends));
    } else if (command === 'O') {
      const c = [next(), next()];
      const r = [next(), next()];
      stroke = { points: [], closed: true };
      strokes.push(stroke);
      for (let k = 0; k < 24; k++) {
        const a = k * Math.PI / 12;
        stroke.points.push([c[0] + Math.cos(a) * r[0], c[1] + Math.sin(a) * r[1]]);
      }
    } else if (command === 'Z' || command === 'z') {
      stroke.closed = true;
    } else {
      throw new Error('Path command ' + command + ' in ' + d);
    }
  }
  return strokes;
}

function curvePoint(p, t) {
  let row = p;
  while (row.length > 1) {
    row = row.slice(1).map(function(q, i) {
      return [row[i][0] + (q[0] - row[i][0]) * t, row[i][1] + (q[1] - row[i][1]) * t];
    });
  }
  return row[0];
}

function boneReaches(bone, on) {
  return !bone.on || bone.on.indexOf(on) >= 0;
}

// Where a point of the picture goes when its bones have moved. `clock` runs
// faster when the picture is busy; `strength` grows from 0 as it wakes.
function bendPoint(p, on, bones, clock, strength) {
  let x = p[0];
  let y = p[1];
  bones.forEach(function(bone) {
    if (!boneReaches(bone, on)) return;
    if (bone.box && (p[0] < bone.box[0] || p[1] < bone.box[1] || p[0] > bone.box[2] || p[1] > bone.box[3])) return;
    const ax = bone.at[0];
    const ay = bone.at[1];
    let pull = 1;
    if (bone.dir) {
      const along = (p[0] - ax) * bone.dir[0] + (p[1] - ay) * bone.dir[1];
      pull = Math.max(0, Math.min(1.4, along / bone.reach));
      pull = pull * pull * (3 - 2 * Math.min(1, pull));
    }
    if (pull === 0) return;
    const wave = Math.sin(clock * (bone.hz || 1) * Math.PI * 2 + (bone.phase || 0));
    if (bone.kind === 'flap') {
      // Folds toward the line through `at`, the way a wing looks from the front.
      const fold = 1 - (bone.fold || 0.6) * strength * (0.5 - 0.5 * wave);
      const nx = bone.axis[0];
      const ny = bone.axis[1];
      const off = (x - ax) * nx + (y - ay) * ny;
      x += nx * off * (fold - 1) * pull;
      y += ny * off * (fold - 1) * pull;
      return;
    }
    if (bone.kind === 'puff') {
      const size = 1 + (bone.swing || 0.1) * wave * strength;
      x = ax + (x - ax) * size;
      y = ay + (y - ay) * size;
      return;
    }
    const angle = bone.kind === 'spin'
      ? clock * (bone.hz || 1) * Math.PI * 2 * (bone.swing < 0 ? -1 : 1) * strength
      : ((bone.swing || 10) * wave + (bone.rest || 0)) * strength * pull * Math.PI / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const dx = x - ax;
    const dy = y - ay;
    x = ax + dx * c - dy * s;
    y = ay + dx * s + dy * c;
  });
  return [x, y];
}

// ---- What each thing does ----------------------------------------------------------
//
// t is seconds since the act began; the answer is how far the picture is from
// its resting place (px), its turn (radians), its squash, and how busy it is.

function madeName(name) {
  return (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;
}

function lapAcross(t, seconds, c) {
  const lap = c.w + c.size * 1.15;
  let along = lap * aliveEase(t / seconds);
  if (along > lap / 2) along -= lap;
  return along * c.faces;
}

const ALIVE_ACTS = {
  swim: function(t, c) {
    if (Math.random() < c.dt * 7) c.emit('bubble', c.nose(), {});
    const x = lapAcross(t, 5, c);
    const dive = Math.sin(t * 2.1) * c.h * 0.07 * aliveEase(t);
    return { x: x, y: dive, turn: Math.cos(t * 2.1) * 0.13 * c.faces * aliveEase(t), busy: t < 5 ? 1.9 : 1 };
  },
  fly: function(t, c) {
    const lift = aliveEase(t / 1);
    return {
      x: lapAcross(t - 0.3, 5, c),
      y: -lift * c.h * 0.06 - Math.sin(t * 1.7) * c.h * 0.1 * lift,
      turn: -Math.cos(t * 1.7) * 0.2 * c.faces * lift,
      busy: 2.4 - Math.abs(Math.sin(t * 0.85))
    };
  },
  flutter: function(t, c) {
    const out = aliveEase(t / 1) * (1 - aliveEase((t - 5) / 1));
    if (Math.random() < c.dt * 4) c.emit('spark', c.middle(), { color: '#fff59d' });
    return {
      x: Math.sin(t * 1.35) * c.w * 0.3 * out,
      y: -Math.sin(t * 2.7) * c.h * 0.16 * out + Math.sin(t * 9) * c.size * 0.03 * out,
      turn: Math.cos(t * 1.35) * 0.3 * out,
      busy: 1.6 + out
    };
  },
  hop: function(t, c) {
    const each = 0.62;
    const n = Math.floor(t / each);
    const u = t / each - n;
    const air = Math.max(0, Math.min(1, (u - 0.16) / 0.68));
    const hopping = n < 8;
    if (hopping) c.once('hop' + n, u > 0.16, function() { c.emit('puff', c.feet(), { n: 4 }); });
    const height = hopping ? Math.sin(air * Math.PI) : 0;
    const low = hopping ? Math.max(0, 1 - u / 0.16) + Math.max(0, (u - 0.84) / 0.16) : 0;
    return {
      x: lapAcross(Math.min(t, 4.96), 4.96, c),
      y: -height * c.size * 0.5,
      turn: hopping ? -Math.cos(air * Math.PI) * 0.2 * c.faces : 0,
      sx: 1 + low * 0.14 - height * 0.05,
      sy: 1 - low * 0.18 + height * 0.09,
      busy: 1.4
    };
  },
  walk: function(t, c) {
    const step = Math.sin(t * Math.PI * 3.6);
    const going = t < 5.4 ? 1 : 0;
    c.once('step' + Math.floor(t * 3.6), going, function() { c.sound(c.heavy ? 'thud' : 'step'); c.emit('puff', c.feet(), { n: c.heavy ? 3 : 1 }); });
    return {
      x: lapAcross(t, 5.4, c),
      y: -Math.abs(step) * c.size * 0.05 * going,
      turn: step * 0.045 * going,
      sy: 1 + Math.abs(step) * 0.03 * going,
      busy: going ? 1.8 : 0.8
    };
  },
  sail: function(t, c) {
    return {
      x: lapAcross(t, 5.6, c),
      y: Math.sin(t * 2.4) * c.size * 0.035,
      turn: Math.sin(t * 2.4 + 1) * 0.075,
      busy: 1.2
    };
  },
  drive: function(t, c) {
    const going = Math.sin(Math.min(1, t / 5) * Math.PI);
    if (Math.random() < c.dt * 9 * going) c.emit('puff', c.tail(), { n: 1 });
    return {
      x: lapAcross(t, 5, c),
      y: -Math.abs(Math.sin(t * 13)) * c.size * 0.012 * going,
      turn: -Math.cos(Math.min(1, t / 5) * Math.PI) * 0.05 * c.faces * (t < 5 ? 1 : 0),
      busy: 0.2 + going * 2.6
    };
  },
  launch: function(t, c) {
    const shake = t < 1.2 ? aliveEase(t / 0.8) : Math.max(0.25, 1 - (t - 1.2) * 0.7);
    const up = aliveEase((t - 1) / 4.4);
    const drift = up * (1 - aliveEase((t - 4.6) / 1));
    c.scroll(up);
    if (t < 5.6 && Math.random() < c.dt * 60) c.emit(t < 2 ? 'puff' : 'flame', c.feet(), { n: 1, spread: t < 1.4 ? 3 : 1 });
    if (t < 5.6 && Math.random() < c.dt * 50) c.emit('flame', c.feet(), { n: 1 });
    return {
      x: Math.sin(t * 61) * c.size * 0.012 * shake + Math.sin(t * 1.6) * c.w * 0.05 * drift,
      y: -aliveEase((t - 1) / 1.2) * c.h * 0.24 + Math.sin(t * 1.9) * c.size * 0.04 * up,
      turn: Math.sin(t * 1.6 + 1.4) * 0.12 * drift,
      sy: 1 + Math.max(0, Math.sin(Math.min(1, Math.max(0, t - 1) / 1.2) * Math.PI)) * 0.14,
      busy: 2.4
    };
  },
  float: function(t, c) {
    const up = Math.sin(Math.min(1, t / 6) * Math.PI);
    return {
      x: Math.sin(t * 0.9) * c.w * 0.16 * up,
      y: -up * c.h * 0.17,
      turn: Math.sin(t * 1.3) * 0.09,
      busy: 1
    };
  },
  // Dancing on the spot, for things that wouldn't go anywhere.
  dance: function(t, c) {
    const beat = t * Math.PI * 1.7;
    const dancing = 1 - aliveEase((t - 5.4) / 0.6);
    const bounce = Math.abs(Math.sin(beat)) * dancing;
    const crouch = (1 - Math.abs(Math.sin(beat))) * dancing;
    c.once('beat' + Math.floor(t * 1.7), t < 5.6, function() { c.sound('boing'); });
    c.once('song', t > 0.4, function() { c.sound('twinkle'); });
    if (Math.random() < c.dt * 5) c.emit(Math.random() < 0.4 ? 'heart' : 'spark', c.anywhere(), { color: '#fff59d' });
    return {
      x: Math.sin(beat / 2) * c.size * 0.12 * dancing,
      y: -bounce * c.size * 0.16,
      turn: Math.sin(beat / 2) * 0.2 * dancing + (t > 3.4 ? aliveEase((t - 3.4) / 1.1) * Math.PI * 2 : 0),
      sx: 1 + crouch * 0.06,
      sy: 1 - crouch * 0.09 + bounce * 0.05,
      busy: 1.4
    };
  },
  // A house at bedtime: the sky goes dark and the windows come on.
  cozy: function(t, c) {
    c.scroll(aliveEase((t - 0.3) / 2.4));
    c.once('lamp', t > 1.7, function() { c.sound('twinkle'); });
    c.light(aliveEase((t - 1.7) / 0.4));
    if (Math.random() < c.dt * 3) c.emit(Math.random() < 0.3 ? 'heart' : 'smoke', c.top(), {});
    const bounce = Math.sin(t * 5) * Math.exp(-t * 1.2);
    return { x: 0, y: 0, turn: 0, sx: 1 - bounce * 0.05, sy: 1 + bounce * 0.07 + Math.sin(t * 2.2) * 0.008, busy: 1 };
  },
  // A tree on a snowy night: it sways, and its lights come on one by one.
  sparkle: function(t, c) {
    c.once('bells', t > 2.6, function() { c.sound('twinkle'); });
    c.light(aliveEase((t - 0.5) / 2));
    if (Math.random() < c.dt * 6) c.emit('spark', c.anywhere(), { color: '#fff59d' });
    return { x: 0, y: 0, turn: Math.sin(t * 2.2) * 0.045, sy: 1 + Math.sin(t * 4.4) * 0.012, busy: 1 };
  }
};

// Where each act happens, how big the picture is there (of the shorter side of
// the screen), and where it rests: `feet` for things that stand on something.
const ALIVE_PLACES = {
  sea: { size: 0.46, at: [0.5, 0.47] },
  sky: { size: 0.46, at: [0.5, 0.48] },
  meadow: { size: 0.5, at: [0.5, 0.84], feet: true },
  flowers: { size: 0.42, at: [0.5, 0.46] },
  night: { size: 0.44, at: [0.5, 0.48] },
  water: { size: 0.52, at: [0.5, 0.7], feet: true },
  road: { size: 0.5, at: [0.5, 0.835], feet: true },
  space: { size: 0.5, at: [0.5, 0.86], feet: true },
  town: { size: 0.56, at: [0.5, 0.85], feet: true },
  snow: { size: 0.66, at: [0.5, 0.88], feet: true }
};

// ---- The scenes ------------------------------------------------------------------

function sceneGradient(ctx, h, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(function(color, i) { g.addColorStop(i / (stops.length - 1), color); });
  return g;
}

function drawCloud(ctx, x, y, r, color) {
  ctx.fillStyle = color || 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  [[-1.1, 0.1, 0.62], [-0.4, -0.3, 0.8], [0.45, -0.15, 0.72], [1.15, 0.15, 0.52], [0, 0.25, 0.7]].forEach(function(b) {
    ctx.moveTo(x + b[0] * r + b[2] * r, y + b[1] * r);
    ctx.arc(x + b[0] * r, y + b[1] * r, b[2] * r, 0, Math.PI * 2);
  });
  ctx.fill();
}

function drawClouds(ctx, w, h, t, speed, low) {
  for (let i = 0; i < 5; i++) {
    const r = h * (0.045 + (i % 3) * 0.018);
    const span = w + r * 5;
    const x = ((i * 0.27 * span + t * speed * (0.6 + (i % 3) * 0.3)) % span + span) % span - r * 2.5;
    drawCloud(ctx, x, h * (0.12 + ((i * 0.37) % 1) * low), r);
  }
}

function drawSun(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(255, 241, 118, 0.35)';
  ctx.rotate(t * 0.12);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(-r * 0.17, r * 1.15);
    ctx.lineTo(r * 0.17, r * 1.15);
    ctx.lineTo(0, r * (1.75 + 0.1 * Math.sin(t * 2 + i)));
    ctx.fill();
  }
  ctx.fillStyle = '#ffee58';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHill(ctx, w, h, y, bump, shift, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= 24; x++) {
    const u = x / 24;
    ctx.lineTo(u * w, y + Math.sin(u * 5 + shift) * bump + Math.sin(u * 11 + shift * 2.3) * bump * 0.3);
  }
  ctx.lineTo(w, h);
  ctx.fill();
}

function drawStars(ctx, w, h, t, shine, drop) {
  for (let i = 0; i < 70; i++) {
    const x = ((i * 0.6180339) % 1) * w;
    const y = (((i * 0.7548776) % 1) * h + (drop || 0) * (0.5 + (i % 3) * 0.4)) % h;
    ctx.globalAlpha = shine * (0.55 + 0.45 * Math.sin(t * 2.5 + i * 1.7));
    ctx.fillStyle = i % 5 === 0 ? '#ffe082' : '#ffffff';
    const r = (1 + (i % 3) * 0.7) * Math.max(1, h / 800);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}

function drawFlowers(ctx, w, h, t, top) {
  const colors = ['#f06292', '#ffd54f', '#ba68c8', '#ffffff', '#ff8a65'];
  for (let i = 0; i < 17; i++) {
    const x = ((i * 0.6180339 + 0.11) % 1) * w;
    const y = h * (top + 0.035 + ((i * 0.37) % 1) * (0.97 - top - 0.035));
    const r = h * 0.009 * (0.7 + y / h);
    const lean = Math.sin(t * 1.8 + i) * r * 0.8;
    ctx.strokeStyle = '#558b2f';
    ctx.lineWidth = r * 0.45;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x, y - r * 2, x + lean, y - r * 3.4);
    ctx.stroke();
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = k * Math.PI * 0.4 + i;
      ctx.moveTo(x + lean, y - r * 3.4);
      ctx.arc(x + lean + Math.cos(a) * r * 0.9, y - r * 3.4 + Math.sin(a) * r * 0.9, r * 0.75, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = '#ffb300';
    ctx.beginPath();
    ctx.arc(x + lean, y - r * 3.4, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWeed(ctx, x, floor, tall, t, color) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = tall * 0.075;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(x + k * tall * 0.1, floor);
    for (let i = 1; i <= 8; i++) {
      const u = i / 8;
      ctx.lineTo(x + k * tall * (0.1 + u * 0.12) + Math.sin(t * 1.6 + u * 4 + k + x) * tall * 0.09 * u, floor - u * tall * (1 - Math.abs(k) * 0.3));
    }
    ctx.stroke();
  }
}

function drawWaves(ctx, w, h, y, size, t, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let i = 0; i <= 40; i++) {
    const x = i / 40 * w;
    ctx.lineTo(x, y + Math.sin(x / size * 1.1 + t * 1.7) * size * 0.16 + Math.sin(x / size * 0.47 - t) * size * 0.1);
  }
  ctx.lineTo(w, h);
  ctx.fill();
}

const ALIVE_SCENES = {
  sea: function(ctx, w, h, t) {
    ctx.fillStyle = sceneGradient(ctx, h, ['#80deea', '#29b6f6', '#0288d1', '#01579b']);
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      const x = w * (0.08 + i * 0.23) + Math.sin(t * 0.5 + i) * w * 0.03;
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.09 + 0.04 * Math.sin(t * 0.9 + i * 2)) + ')';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w * 0.07, 0);
      ctx.lineTo(x - w * 0.04, h * 0.9);
      ctx.lineTo(x - w * 0.2, h * 0.9);
      ctx.fill();
    }
    for (let i = 0; i < 4; i++) {
      const r = h * 0.018;
      const x = w - ((t * h * 0.05 + i * w * 0.31) % (w * 1.2)) + w * 0.1;
      const y = h * (0.18 + i * 0.15) + Math.sin(t + i) * r;
      ctx.fillStyle = 'rgba(1, 87, 155, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2);
      ctx.moveTo(x + r * 1.2, y);
      ctx.lineTo(x + r * 2.7, y - r);
      ctx.lineTo(x + r * 2.7, y + r);
      ctx.fill();
    }
    drawHill(ctx, w, h, h * 0.88, h * 0.022, 1, '#ffcc80');
    drawHill(ctx, w, h, h * 0.92, h * 0.016, 3.4, '#ffe0b2');
    drawWeed(ctx, w * 0.07, h * 0.93, h * 0.32, t, '#2e7d32');
    drawWeed(ctx, w * 0.93, h * 0.94, h * 0.4, t, '#00897b');
    drawWeed(ctx, w * 0.83, h * 0.92, h * 0.2, t, '#66bb6a');
    [[0.2, '#ff8a80'], [0.71, '#f48fb1']].forEach(function(coral) {
      ctx.fillStyle = coral[1];
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = Math.PI * (1.15 + k * 0.175);
        const x = w * coral[0];
        ctx.moveTo(x, h * 0.93);
        ctx.arc(x + Math.cos(a) * h * 0.045, h * 0.93 + Math.sin(a) * h * 0.055, h * 0.018, 0, Math.PI * 2);
      }
      ctx.fill();
    });
  },
  sky: function(ctx, w, h, t) {
    ctx.fillStyle = sceneGradient(ctx, h, ['#4fc3f7', '#b3e5fc', '#fff8e1']);
    ctx.fillRect(0, 0, w, h);
    drawSun(ctx, w * 0.86, h * 0.17, h * 0.075, t);
    drawHill(ctx, w, h, h * 0.88, h * 0.03, 0.6, '#aed581');
    drawHill(ctx, w, h, h * 0.94, h * 0.02, 2.2, '#7cb342');
    drawClouds(ctx, w, h, t, -h * 0.09, 0.62);
  },
  meadow: function(ctx, w, h, t) {
    ctx.fillStyle = sceneGradient(ctx, h, ['#81d4fa', '#e1f5fe', '#e1f5fe']);
    ctx.fillRect(0, 0, w, h);
    drawSun(ctx, w * 0.14, h * 0.17, h * 0.075, t);
    drawClouds(ctx, w, h, t, h * 0.02, 0.24);
    drawHill(ctx, w, h, h * 0.62, h * 0.05, 0.4, '#c5e1a5');
    drawHill(ctx, w, h, h * 0.7, h * 0.035, 2.6, '#aed581');
    drawHill(ctx, w, h, h * 0.78, h * 0.012, 4.4, '#8bc34a');
    drawFlowers(ctx, w, h, t, 0.79);
  },
  flowers: function(ctx, w, h, t) {
    ALIVE_SCENES.meadow(ctx, w, h, t);
  },
  water: function(ctx, w, h, t) {
    ctx.fillStyle = sceneGradient(ctx, h * 0.7, ['#4fc3f7', '#b3e5fc', '#ffecb3']);
    ctx.fillRect(0, 0, w, h);
    drawSun(ctx, w * 0.82, h * 0.2, h * 0.08, t);
    drawClouds(ctx, w, h, t, h * 0.02, 0.22);
    ctx.fillStyle = '#9ccc65';
    ctx.beginPath();
    ctx.ellipse(w * 0.24, h * 0.63, Math.min(w, h) * 0.34, h * 0.085, 0, 0, Math.PI * 2);
    ctx.ellipse(w * 0.4, h * 0.63, Math.min(w, h) * 0.22, h * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    drawWaves(ctx, w, h, h * 0.62, h * 0.12, t * 0.7, '#4dd0e1');
    drawWaves(ctx, w, h, h * 0.66, h * 0.14, -t * 0.8 + 2, '#26c6da');
  },
  road: function(ctx, w, h, t) {
    ctx.fillStyle = sceneGradient(ctx, h, ['#81d4fa', '#e1f5fe', '#e1f5fe']);
    ctx.fillRect(0, 0, w, h);
    drawSun(ctx, w * 0.86, h * 0.17, h * 0.075, t);
    drawClouds(ctx, w, h, t, h * 0.02, 0.26);
    drawHill(ctx, w, h, h * 0.62, h * 0.04, 1.6, '#c5e1a5');
    drawHill(ctx, w, h, h * 0.71, h * 0.02, 3.6, '#9ccc65');
    ctx.fillStyle = '#78909c';
    ctx.fillRect(0, h * 0.775, w, h * 0.13);
    ctx.fillStyle = '#cfd8dc';
    ctx.fillRect(0, h * 0.765, w, h * 0.012);
    ctx.fillRect(0, h * 0.9, w, h * 0.012);
    ctx.fillStyle = '#fff59d';
    for (let i = 0; i < 9; i++) ctx.fillRect(w * (0.02 + i * 0.115), h * 0.858, w * 0.055, h * 0.012);
    drawFlowers(ctx, w, h, t, 0.91);
  },
  night: function(ctx, w, h, t) {
    ctx.fillStyle = sceneGradient(ctx, h, ['#0d1440', '#283593', '#7e57c2']);
    ctx.fillRect(0, 0, w, h);
    drawStars(ctx, w, h * 0.8, t, 1);
    for (let i = 0; i < 6; i++) {
      drawSpark(ctx, w * ((i * 0.618 + 0.1) % 1), h * (0.1 + (i * 0.37) % 0.6), h * 0.016 * (1 + Math.sin(t * 2 + i * 2)), '#fff9c4');
    }
    drawHill(ctx, w, h, h * 0.82, h * 0.04, 0.4, '#3a3f86');
    drawHill(ctx, w, h, h * 0.9, h * 0.025, 2.6, '#2a2f6b');
  },
  // From the launch pad up through the clouds to the stars.
  space: function(ctx, w, h, t, up) {
    const mix = function(a, b, c) {
      return up < 0.5 ? mixHexColors(a, b, up * 2) : mixHexColors(b, c, up * 2 - 1);
    };
    ctx.fillStyle = sceneGradient(ctx, h, [mix('#4fc3f7', '#283593', '#0b1030'), mix('#e1f5fe', '#7986cb', '#1a1f4d')]);
    ctx.fillRect(0, 0, w, h);
    const drop = up * h * 2.6;
    if (up > 0.3) drawStars(ctx, w, h, t, Math.min(1, (up - 0.3) * 2), drop * 0.6 + t * h * 0.03);
    for (let i = 0; i < 6; i++) {
      drawCloud(ctx, w * ((i * 0.41 + 0.08) % 1), -h * (0.05 + i * 0.22) + drop, h * 0.07, 'rgba(255, 255, 255, 0.85)');
    }
    if (up > 0.45) {
      const near = aliveEase((up - 0.45) / 0.5);
      const moon = h * 0.1;
      ctx.fillStyle = '#eceff1';
      ctx.beginPath();
      ctx.arc(w * 0.83, h * (-0.15 + near * 0.37), moon, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b0bec5';
      [[-0.35, -0.2, 0.22], [0.3, 0.3, 0.28], [0.25, -0.4, 0.14], [-0.3, 0.42, 0.13]].forEach(function(crater) {
        ctx.beginPath();
        ctx.arc(w * 0.83 + crater[0] * moon, h * (-0.15 + near * 0.37) + crater[1] * moon, crater[2] * moon, 0, Math.PI * 2);
        ctx.fill();
      });
      const x = w * 0.15;
      const y = h * (-0.2 + near * 0.55);
      ctx.fillStyle = '#ffab91';
      ctx.beginPath();
      ctx.arc(x, y, h * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffe082';
      ctx.lineWidth = h * 0.012;
      ctx.beginPath();
      ctx.ellipse(x, y, h * 0.1, h * 0.025, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawHill(ctx, w, h + drop, h * 0.8 + drop, h * 0.02, 0.8, '#9ccc65');
    ctx.fillStyle = '#90a4ae';
    ctx.fillRect(w * 0.5 - h * 0.24, h * 0.855 + drop, h * 0.48, h * 0.03);
    ctx.fillStyle = '#78909c';
    ctx.fillRect(w * 0.5 - h * 0.28, h * 0.885 + drop, h * 0.56, h * 0.2);
  },
  town: function(ctx, w, h, t, late) {
    ctx.fillStyle = sceneGradient(ctx, h, [mixHexColors('#81d4fa', '#1a237e', late), mixHexColors('#e1f5fe', '#ff8a65', late * 0.55)]);
    ctx.fillRect(0, 0, w, h);
    if (late > 0) drawStars(ctx, w, h * 0.5, t, late);
    drawSun(ctx, w * 0.14, h * (0.2 + late * 0.75), h * 0.075, t);
    ctx.globalAlpha = late;
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.arc(w * 0.85, h * (0.5 - late * 0.32), h * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mixHexColors('#81d4fa', '#1f2a80', late);
    ctx.beginPath();
    ctx.arc(w * 0.85 + h * 0.032, h * (0.485 - late * 0.32), h * 0.056, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1 - late * 0.75;
    drawClouds(ctx, w, h, t, h * 0.02, 0.2);
    ctx.globalAlpha = 1;
    drawHill(ctx, w, h, h * 0.66, h * 0.045, 0.4, mixHexColors('#c5e1a5', '#33527a', late));
    drawHill(ctx, w, h, h * 0.78, h * 0.016, 4.4, mixHexColors('#8bc34a', '#3b6e58', late));
    drawFlowers(ctx, w, h, t, 0.84);
  },
  snow: function(ctx, w, h, t) {
    ctx.fillStyle = sceneGradient(ctx, h, ['#1a237e', '#3949ab', '#9fa8da']);
    ctx.fillRect(0, 0, w, h);
    drawStars(ctx, w, h * 0.6, t, 0.9);
    ctx.fillStyle = '#fffde7';
    ctx.beginPath();
    ctx.arc(w * 0.84, h * 0.17, h * 0.07, 0, Math.PI * 2);
    ctx.fill();
    drawHill(ctx, w, h, h * 0.68, h * 0.05, 0.4, '#c5cae9');
    drawHill(ctx, w, h, h * 0.8, h * 0.02, 3.2, '#ffffff');
  }
};

// What passes in front of the picture.
const ALIVE_FRONTS = {
  sea: function(ctx, w, h, t) {
    drawWeed(ctx, w * 0.17, h * 1.02, h * 0.24, t, '#1b5e20');
    drawWeed(ctx, w * 0.77, h * 1.03, h * 0.2, t, '#00695c');
  },
  water: function(ctx, w, h, t) {
    drawWaves(ctx, w, h, h * 0.69, h * 0.13, t, 'rgba(0, 172, 193, 0.72)');
    drawWaves(ctx, w, h, h * 0.8, h * 0.16, -t * 0.9 + 1, 'rgba(0, 151, 167, 0.85)');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 12; i++) {
      const x = ((i * 0.6180339) % 1) * w;
      const y = h * (0.75 + ((i * 0.37) % 1) * 0.2);
      const long = h * 0.03 * (1 + Math.sin(t * 2 + i * 2));
      ctx.fillRect(x - long / 2, y, long, Math.max(2, h * 0.004));
    }
  },
  snow: function(ctx, w, h, t) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) {
      const r = h * (0.003 + (i % 4) * 0.0016);
      const x = (((i * 0.6180339) % 1) * w + Math.sin(t + i) * h * 0.02);
      const y = (((i * 0.7548776) % 1) * h + t * h * (0.05 + (i % 4) * 0.02)) % h;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

// ---- Sounds ------------------------------------------------------------------------

const AFTER_ITS_NAME = { cat: 0.79, caterpillar: 1.06, cow: 1.08, dog: 0.86, duck: 1.56, frog: 0.83, horse: 0.88, pig: 0.76, rabbit: 0.84, rooster: 0.84, sheep: 0.91, snake: 0.79 };

function createAliveSounds(audio) {
  const clips = {};

  function tone(line, at, type, from, to, volume, length) {
    const ctx = line.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.03, length * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain);
    gain.connect(line.out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  function rush(line, at, from, to, volume, length) {
    const ctx = line.ctx;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.setValueAtTime(from, at);
    low.frequency.exponentialRampToValueAtTime(to, at + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + length * 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    noise.connect(low);
    low.connect(gain);
    gain.connect(line.out);
    noise.start(at);
  }

  function throat(line, at, from, top, to, length) {
    const ctx = line.ctx;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0, beat = 0; i < data.length; beat++) {
      const t = i / data.length;
      const pitch = t < 0.15 ? from + (top - from) * t / 0.15 : top * Math.pow(to / top, (t - 0.15) / 0.85);
      const period = Math.round(ctx.sampleRate / pitch * (0.85 + Math.random() * 0.3));
      const loud = Math.random() < 0.03 ? 0 : (1 - Math.random() * 0.3) * (beat % 2 ? 0.65 : 1);
      for (let j = 0; j < period && i + j < data.length; j++) {
        data[i + j] += loud * (Math.exp(-j / 8) + 0.04 * (Math.random() * 2 - 1) * Math.exp(-j / (period * 0.3)));
      }
      i += period;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.start(at);
    return source;
  }

  function mouth(line, source, at, length, size, volume, opens, shapes) {
    const ctx = line.ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    opens.forEach(function(point) { gain.gain.linearRampToValueAtTime(point[1] * volume, at + point[0] * length); });
    shapes.forEach(function(shape) {
      const filter = ctx.createBiquadFilter();
      const level = ctx.createGain();
      filter.type = shape[0];
      filter.Q.value = shape[1];
      level.gain.value = shape[2];
      filter.frequency.setValueAtTime(shape[3][0][1] * size, at);
      shape[3].forEach(function(point) { filter.frequency.linearRampToValueAtTime(point[1] * size, at + point[0] * length); });
      source.connect(filter);
      filter.connect(level);
      level.connect(gain);
    });
    gain.connect(line.out);
  }

  const made = {
    boing: function(line, at) { tone(line, at, 'sine', 210, 520, 0.12, 0.17); },
    step: function(line, at) { tone(line, at, 'sine', 190, 110, 0.07, 0.07); },
    thud: function(line, at) { tone(line, at, 'sine', 95, 45, 0.3, 0.2); },
    pop: function(line, at) { tone(line, at, 'sine', 420, 980, 0.1, 0.09); },
    tick: function(line, at) {
      [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05].forEach(function(gap, i) { tone(line, at + gap, 'triangle', i % 2 ? 1250 : 1750, i % 2 ? 1150 : 1600, 0.1, 0.035); });
    },
    hum: function(line, at) {
      const ctx = line.ctx;
      const voice = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const level = ctx.createGain();
      const wobble = ctx.createOscillator();
      const depth = ctx.createGain();
      voice.type = 'triangle';
      voice.frequency.setValueAtTime(330, at);
      voice.frequency.setValueAtTime(330, at + 0.75);
      voice.frequency.linearRampToValueAtTime(392, at + 1);
      filter.type = 'lowpass';
      filter.frequency.value = 2600;
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(0.26, at + 0.08);
      level.gain.setValueAtTime(0.26, at + 0.9);
      level.gain.linearRampToValueAtTime(0, at + 1.1);
      wobble.frequency.value = 7;
      depth.gain.value = 0.09;
      wobble.connect(depth);
      depth.connect(level.gain);
      voice.connect(filter);
      filter.connect(level);
      level.connect(line.out);
      voice.start(at);
      wobble.start(at);
      voice.stop(at + 1.15);
      wobble.stop(at + 1.15);
    },
    splash: function(line, at) { rush(line, at, 2600, 380, 0.13, 0.7); },
    bigsplash: function(line, at) {
      rush(line, at, 2600, 300, 0.15, 0.95);
      tone(line, at, 'sine', 170, 55, 0.22, 0.12);
    },
    whoosh: function(line, at) { rush(line, at, 500, 2400, 0.1, 0.6); },
    rumble: function(line, at) {
      rush(line, at, 160, 900, 0.4, 4.6);
      tone(line, at + 1, 'sawtooth', 60, 220, 0.05, 3);
    },
    horn: function(line, at) {
      [0, 0.24].forEach(function(gap) {
        tone(line, at + gap, 'triangle', 392, 390, 0.13, 0.17);
        tone(line, at + gap, 'triangle', 494, 492, 0.1, 0.17);
      });
    },
    toot: function(line, at) {
      [0, 0.4].forEach(function(gap, i) {
        [466, 587, 698].forEach(function(f) { tone(line, at + gap, 'triangle', f, f * 0.98, 0.07, i ? 0.7 : 0.3); });
      });
    },
    twinkle: function(line, at) {
      [1047, 1319, 1568, 2093].forEach(function(f, i) { tone(line, at + i * 0.09, 'sine', f, f, 0.07, 0.4); });
    },
    tweet: function(line, at) {
      [0, 0.16, 0.32, 0.56].forEach(function(gap, i) { tone(line, at + gap, 'sine', 2100 + i * 160, 3000 + i * 100, 0.06, 0.1); });
    },
    whale: function(line, at) {
      tone(line, at, 'sine', 160, 330, 0.16, 0.9);
      tone(line, at + 0.85, 'sine', 340, 140, 0.16, 1.1);
    },
    roar: function(line, at) {
      tone(line, at, 'sawtooth', 150, 62, 0.16, 0.9);
      tone(line, at, 'square', 78, 44, 0.07, 0.9);
      rush(line, at, 900, 180, 0.12, 0.9);
    },
    buzz: function(line, at) {
      tone(line, at, 'sawtooth', 190, 230, 0.05, 0.5);
      tone(line, at + 0.5, 'sawtooth', 230, 180, 0.05, 0.5);
    },
    cluck: function(line, at, up) {
      [0, 0.15, 0.3].forEach(function(gap) { tone(line, at + gap, 'triangle', 620 * up, 420 * up, 0.12, 0.07); });
      tone(line, at + 0.47, 'triangle', 480 * up, 900 * up, 0.13, 0.26);
    },
    hoot: function(line, at, up) {
      tone(line, at, 'sine', 400 * up, 370 * up, 0.18, 0.24);
      tone(line, at + 0.38, 'sine', 410 * up, 330 * up, 0.18, 0.6);
    },
    squeak: function(line, at, up) { [0, 0.14, 0.34].forEach(function(gap) { tone(line, at + gap, 'sine', 1700 * up, 2500 * up, 0.08, 0.09); }); },
    chatter: function(line, at, up) {
      [0, 0.1, 0.2, 0.34, 0.44, 0.54].forEach(function(gap, i) { tone(line, at + gap, 'triangle', (i % 2 ? 760 : 540) * up, (i % 2 ? 1050 : 820) * up, 0.12, 0.08); });
    },
    honk: function(line, at, up) {
      [0, 0.24, 0.48].forEach(function(gap) { tone(line, at + gap, 'sawtooth', 330 * up, 250 * up, 0.07, 0.17); });
    },
    yip: function(line, at, up) { [0, 0.2].forEach(function(gap) { tone(line, at + gap, 'triangle', 700 * up, 1250 * up, 0.14, 0.11); }); },
    bubbles: function(line, at, up) {
      [0, 0.11, 0.2, 0.36, 0.44, 0.58].forEach(function(gap, i) { tone(line, at + gap, 'sine', (300 + i % 3 * 120) * up, (620 + i % 3 * 160) * up, 0.11, 0.08); });
    },
    munch: function(line, at) {
      rush(line, at, 1700, 500, 0.2, 0.12);
      tone(line, at, 'triangle', 190, 110, 0.12, 0.09);
    },
    burp: function(line, at, up) {
      const length = 0.5 * Math.sqrt(1.1 / up);
      mouth(line, throat(line, at, 112 * up, 124 * up, 70 * up, length), at, length, Math.sqrt(up), 1.3, [[0.02, 0.7], [0.1, 1], [0.5, 0.75], [0.85, 0.5], [0.92, 0]], [
        ['bandpass', 5, 1, [[0, 250], [0.1, 520], [0.8, 480], [0.92, 250]]],
        ['bandpass', 7, 0.75, [[0, 800], [0.1, 1300], [0.8, 1250], [0.92, 800]]],
        ['bandpass', 8, 0.35, [[0, 1900], [0.1, 1650], [1, 1650]]],
        ['lowpass', 0.7, 0.12, [[0, 350]]]
      ]);
      rush(line, at + length * 0.94, 2500, 800, 0.04, 0.03);
    },
    snore: function(line, at) {
      rush(line, at, 260, 700, 0.16, 0.9);
      rush(line, at + 1.1, 900, 260, 0.1, 0.9);
    }
  };

  function playClip(key, up, from) {
    audio.whenRunning(function(ctx) {
      if (!clips[key]) {
        clips[key] = fetch('assets/animals/sounds/' + key + '.m4a')
          .then(function(answer) { return answer.arrayBuffer(); })
          .then(function(data) {
            return new Promise(function(resolve, reject) { ctx.decodeAudioData(data, resolve, reject); });
          });
      }
      clips[key].then(function(buffer) {
        audio.playAlone(key, function(line, at) {
          const source = line.ctx.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = up;
          source.connect(line.out);
          source.start(at, from);
        });
      }).catch(function() { delete clips[key]; });
    });
  }

  // `up` lifts the pitch: 1.5 is a baby's voice.
  return function play(key, up, from) {
    if (!key) return;
    if (!made[key]) {
      playClip(key, up || 1, from || AFTER_ITS_NAME[key] || 0);
      return;
    }
    audio.playAlone(key, function(line, at) { made[key](line, at, up || 1); });
  };
}

// ---- The show ------------------------------------------------------------------------

function createComeAlive(audio) {
  const sound = createAliveSounds(audio);
  let show = null;

  // `from` says where the picture stands on the board: x and y are where its
  // point (0, 0) is, in px, and `scale` is px per unit.
  function start(figure, from) {
    show = {
      figure: figure,
      parts: figure.parts.map(function(part) {
        return Object.assign({}, part, {
          strokes: part.points ? [{ points: part.points, closed: true }] : pathPoints(part.d)
        });
      }),
      from: from,
      age: 0,
      act: -1,
      clock: 0,
      scroll: 0,
      light: 0,
      done: {},
      bits: [],
      now: null,
      rested: 0,
      trick: 0,
      trickNo: 0,
      told: {},
      dyed: null,
      quake: 0,
      apart: null,
      nudge: [0, 0],
      blink: 1.6,
      blinked: 0,
      dots: Math.random() * 6
    };
  }

  function makeNoise(key) {
    sound(key, 1, ALIVE_NOISE_AT[key]);
  }

  function stop() {
    show = null;
  }

  // Where the picture is resting: on the board at first, then at home in its scene.
  function restingAt(w, h) {
    const place = ALIVE_PLACES[show.figure.place];
    const box = show.figure.box;
    const size = place.size * Math.min(w, h) * (show.figure.size || 1);
    const scale = size / Math.max(box.w, box.h);
    const pivot = [box.x + box.w / 2, place.feet ? box.y + box.h : box.y + box.h / 2];
    const moved = aliveEase((show.age - 0.25) / 0.95);
    const from = show.from;
    const fx = from.x + pivot[0] * from.scale;
    const fy = from.y + pivot[1] * from.scale;
    return {
      pivot: pivot,
      scale: from.scale + (scale - from.scale) * moved,
      x: fx + (place.at[0] * w - fx) * moved,
      y: fy + ((place.at[1] + (show.figure.sink || 0)) * h - fy) * moved,
      size: size
    };
  }

  function toScreen(p) {
    const n = show.now;
    const x = (p[0] - n.pivot[0]) * n.scale * n.sx;
    const y = (p[1] - n.pivot[1]) * n.scale * n.sy;
    const c = Math.cos(n.turn);
    const s = Math.sin(n.turn);
    return [n.x + x * c - y * s, n.y + x * s + y * c];
  }

  function emit(kind, at, options) {
    const size = show.now.size;
    const spread = options.spread || 1;
    for (let i = 0; i < (options.n || 1); i++) {
      const side = Math.random() * 2 - 1;
      const bit = { kind: kind, x: at[0], y: at[1], vx: side * size * 0.3 * spread, vy: 0, age: 0, life: 1, r: size * 0.03, color: options.color };
      if (kind === 'bubble') {
        Object.assign(bit, { vx: side * size * 0.06, vy: -size * (0.3 + Math.random() * 0.3), life: 2.4, r: size * (0.015 + Math.random() * 0.03) });
      } else if (kind === 'puff') {
        Object.assign(bit, { vy: -size * 0.08 * Math.random(), life: 0.9, r: size * (0.05 + Math.random() * 0.05) });
      } else if (kind === 'smoke' || kind === 'heart') {
        Object.assign(bit, { vx: side * size * 0.06 + size * 0.04, vy: -size * 0.2, life: 2.4, r: size * 0.045 });
      } else if (kind === 'flame') {
        Object.assign(bit, { x: at[0] + side * size * 0.07, vx: side * size * 0.12, vy: size * (0.9 + Math.random() * 0.6), life: 0.45, r: size * (0.04 + Math.random() * 0.04) });
      } else if (kind === 'spark') {
        Object.assign(bit, { vx: side * size * 0.2, vy: -size * 0.12 * Math.random(), life: 0.9, r: size * 0.03 });
      } else if (kind === 'love') {
        Object.assign(bit, { kind: 'heart', vx: side * size * 0.5, vy: -size * (0.5 + Math.random() * 0.4), life: 1.2, r: size * 0.06 });
      }
      show.bits.push(bit);
    }
  }

  function step(dt, w, h) {
    if (!show) return;
    show.age += dt;
    const figure = show.figure;
    const rest = restingAt(w, h);
    const began = show.act < 0;
    if (show.age > ALIVE_OPEN_SECONDS + 0.2 && !isPlayingWithHer()) show.act = show.act < 0 ? 0 : show.act + dt;
    show.rested = show.act >= ALIVE_ACT_SECONDS[figure.act] && !isPlayingWithHer() ? show.rested + dt : 0;
    let pose = { x: 0, y: 0, turn: 0, busy: 1 };
    if (!show.now) show.now = Object.assign({ turn: 0, sx: 1, sy: 1 }, rest);
    if (show.act >= 0) {
      if (began) makeNoise(figure.act === 'launch' ? 'rumble' : figure.sound);
      const box = figure.box;
      const c = {
        w: w, h: h, dt: dt, size: rest.size, faces: figure.faces || 1, heavy: figure.heavy,
        emit: emit, sound: sound,
        once: function(key, when, run) {
          if (!when || show.done[key]) return;
          show.done[key] = true;
          run();
        },
        scroll: function(to) { show.scroll = to; },
        light: function(to) { show.light = to; },
        nose: function() { return toScreen([box.x + (figure.faces < 0 ? 0 : box.w), box.y + box.h * 0.45]); },
        tail: function() { return toScreen([box.x + (figure.faces < 0 ? box.w : 0), box.y + box.h * 0.9]); },
        middle: function() { return toScreen([box.x + box.w / 2, box.y + box.h / 2]); },
        feet: function() { return toScreen([box.x + box.w / 2, box.y + box.h]); },
        top: function() { return toScreen(figure.chimney || [box.x + box.w / 2, box.y]); },
        anywhere: function() { return toScreen([box.x + Math.random() * box.w, box.y + Math.random() * box.h]); }
      };
      pose = ALIVE_ACTS[figure.act](show.act, c);
    }
    const wake = Math.sin(Math.min(1, show.age / 0.5) * Math.PI) * 0.1;
    if (show.apart) pose = show.apart.pose;
    show.pose = pose;
    keepInView(dt, rest, pose, w, h);
    show.now = {
      pivot: rest.pivot, scale: rest.scale, size: rest.size,
      x: rest.x + pose.x + show.nudge[0], y: rest.y + pose.y + show.nudge[1], turn: pose.turn,
      sx: (pose.sx || 1) * (1 + wake), sy: (pose.sy || 1) * (1 + wake)
    };
    show.quake = Math.max(0, show.quake - dt);
    if (show.trick > 0) stepTrick(dt, rest, w, h);
    if (show.apart) stepApart(dt, w, h);
    if (show.trick > 0 && ALIVE_TRICKS[figure.key].peek) show.bits = show.bits.filter(function(bit) { return bit.kind !== 'smoke' && bit.kind !== 'heart'; });
    show.clock += dt * pose.busy;
    show.blink -= dt;
    if (show.blink < 0) {
      show.blink = 1.4 + Math.random() * 2.4;
      show.blinked = 0.16;
    }
    show.blinked = Math.max(0, show.blinked - dt);
    show.bits = show.bits.filter(function(bit) {
      bit.age += dt;
      if (bit.follow) {
        const at = atBox(bit.follow[0], bit.follow[1]);
        bit.x = at[0];
        bit.y = at[1];
      }
      bit.vy += (bit.heavy || 0) * show.now.size * 3.4 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      if ((bit.kind === 'ball' || bit.kind === 'egg') && bit.vy > 0 && bit.y > h * 0.92 - bit.r) {
        bit.y = h * 0.92 - bit.r;
        bit.vy *= bit.kind === 'egg' ? 0 : -0.62;
        if (bit.kind === 'egg' && !bit.landed) {
          bit.landed = bit.age;
          bit.vx = 0;
        }
      }
      if (bit.kind === 'egg' && bit.landed && bit.age > bit.landed + 0.5 && !bit.hatched) {
        bit.hatched = true;
        sound('tweet');
      }
      bit.vx *= 1 - dt * 1.4;
      return bit.age < bit.life;
    }).slice(-140);
  }

  function isPlayingWithHer() {
    return !!show.apart || show.trick > 0;
  }

  function keepInView(dt, rest, pose, w, h) {
    const box = show.figure.box;
    const across = (box.x + box.w / 2 - rest.pivot[0]) * rest.scale;
    const down = (box.y + box.h / 2 - rest.pivot[1]) * rest.scale;
    const middle = [
      rest.x + pose.x + across * Math.cos(pose.turn) - down * Math.sin(pose.turn),
      rest.y + pose.y + across * Math.sin(pose.turn) + down * Math.cos(pose.turn)
    ];
    const room = [w, h];
    const trip = [pose.x, pose.y];
    [box.w, box.h].forEach(function(long, i) {
      const half = Math.min(room[i] / 2, long * rest.scale * 0.55);
      const inside = Math.max(half, Math.min(room[i] - half, middle[i]));
      const home = Math.max(-Math.abs(trip[i]), Math.min(Math.abs(trip[i]), inside - middle[i]));
      const to = isPlayingWithHer() ? home : 0;
      show.nudge[i] += (to - show.nudge[i]) * (1 - Math.exp(-dt * (isPlayingWithHer() ? 12 : 3)));
    });
  }

  function atBox(fx, fy) {
    const box = show.figure.box;
    return toScreen([box.x + (show.figure.faces < 0 ? 1 - fx : fx) * box.w, box.y + fy * box.h]);
  }

  function trickTools(rest, w, h) {
    const size = rest.size;
    const faces = show.figure.faces || 1;
    function bit(kind, at, options) {
      show.bits.push(Object.assign({ kind: kind, x: at[0], y: at[1], vx: 0, vy: 0, age: 0, life: 1, r: size * 0.04 }, options));
    }
    return {
      w: w, h: h, size: size, faces: faces, at: atBox, bit: bit,
      home: [rest.x + show.pose.x + show.nudge[0], rest.y + show.pose.y + show.nudge[1]],
      shake: function(seconds) { show.quake = Math.max(show.quake, seconds); },
      dye: function(colors) { show.dyed = colors[show.trickNo % colors.length]; },
      spray: function(kind, at, n, o) {
        for (let i = 0; i < n; i++) {
          const side = Math.random() * 2 - 1;
          bit(kind, at, {
            vx: (side * o.vx + (o.push || 0) * faces) * size,
            vy: (o.up ? o.vy * (0.6 + Math.random() * 0.5) : (Math.random() * 2 - 1) * o.vy) * size,
            r: o.r * size * (0.6 + Math.random() * 0.7), life: (o.life || 1.6) * (0.75 + Math.random() * 0.4),
            heavy: o.heavy || (kind === 'drop' || kind === 'ball' ? 1 : 0),
            color: kind === 'ball' ? TRICK_COLORS[Math.floor(Math.random() * 6)] : kind === 'goldstar' ? '#ffd54f' : o.colors ? pickFrom(o.colors) : undefined,
            spin: Math.random() * 6
          });
        }
      }
    };
  }

  function pickFrom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function stepTrick(dt, rest, w, h) {
    const plan = ALIVE_TRICKS[show.figure.key];
    const tools = trickTools(rest, w, h);
    const fresh = !show.told.started;
    if (!fresh) show.trick = Math.max(0, show.trick - dt / plan.seconds);
    const u = 1 - show.trick;
    const move = plan.pose(u, tools);
    const n = show.now;
    n.x += (move.x || 0) * rest.size;
    n.y += (move.y || 0) * rest.size;
    n.sx *= move.sx == null ? 1 : move.sx;
    n.sy *= move.sy == null ? 1 : move.sy;
    n.turn += move.turn || 0;
    if (move.spin) {
      n.spin = move.spin * Math.PI * 2;
    }
    if (fresh) {
      show.told.started = true;
      if (plan.start) plan.start(tools);
    }
    plan.sounds.forEach(function(cue, i) {
      if (u < cue[1] || show.told['s' + i]) return;
      show.told['s' + i] = true;
      makeNoise(cue[0]);
    });
    (plan.times || []).forEach(function(cue, i) {
      if (u < cue[0] || show.told['t' + i]) return;
      show.told['t' + i] = true;
      cue[1](tools);
    });
    if (plan.each && show.trick > 0) plan.each(u, tools);
  }

  function doTrick() {
    show.trick = 1;
    show.trickNo += 1;
    show.told = {};
  }


  const TUMBLE_PULL = { space: 0, sea: 0.45, sky: 0.7 };

  function knockDown(from) {
    const size = Math.max(show.figure.box.w, show.figure.box.h);
    const hit = from[0] < show.now.x ? 1 : -1;
    const blocks = show.parts.filter(function(part) { return !part.detail; }).map(function(part) {
      const points = part.strokes[0].points;
      const m = points.reduce(function(sum, p) { return [sum[0] + p[0] / points.length, sum[1] + p[1] / points.length]; }, [0, 0]);
      const reach = Math.min.apply(null, points.map(function(p, i) {
        const q = points[(i + 1) % points.length];
        return Math.hypot((p[0] + q[0]) / 2 - m[0], (p[1] + q[1]) / 2 - m[1]);
      }));
      return {
        on: part.on, m: m, reach: reach, points: points, x: 0, y: 0, turn: 0,
        vx: ((m[0] - show.now.pivot[0]) / size * 2.4 + hit * (0.3 + Math.random() * 0.5) + Math.random() - 0.5) * size,
        vy: show.figure.place === 'space' ? ((m[1] - show.now.pivot[1]) / size * 0.9 + Math.random() * 0.3) * size : -(0.9 + Math.random() * 1.3) * size, vt: (Math.random() - 0.5) * 9, bumps: 0
      };
    });
    show.apart = { blocks: blocks, age: 0, joining: 0, loose: 0, pose: show.pose, size: size };
    show.trick = 0;
    sound('thud');
    sound('boing');
  }

  function stepApart(dt, w, h) {
    const apart = show.apart;
    apart.age += dt;
    const n = show.now;
    apart.loose = Math.max(0, Math.min(1, apart.loose + dt / 0.14 * (apart.joining > 0.35 ? -1 : 1)));
    if (apart.joining > 0) {
      apart.joining += dt;
      let away = 0;
      apart.blocks.forEach(function(block, i) {
        const t = Math.max(0, Math.min(1, (apart.joining - i * 0.07) / 0.38));
        if (t === 1 && !block.home) {
          block.home = true;
          sound('pop', 0.8 + i * 0.12);
        }
        const left = 1 - alivePop(t);
        block.x = block.from[0] * left;
        block.y = block.from[1] * left - Math.sin(t * Math.PI) * apart.size * 0.12;
        block.turn = block.from[2] * left;
        if (t < 1) away += 1;
      });
      if (!away) {
        show.apart = null;
        doTrick();
      }
      return;
    }
    const pull = TUMBLE_PULL[show.figure.place] == null ? 1 : TUMBLE_PULL[show.figure.place];
    const floats = show.figure.place === 'water';
    const ground = h * (floats ? 0.8 : 0.95);
    const floor = (ground - n.y) / n.scale + n.pivot[1];
    const left = -n.x / n.scale + n.pivot[0];
    const right = (w - n.x) / n.scale + n.pivot[0];
    apart.blocks.forEach(function(block) {
      block.vy += apart.size * 5.5 * pull * dt;
      if (!pull) {
        block.vx *= 1 - dt * 0.9;
        block.vy *= 1 - dt * 0.9;
      }
      block.x += block.vx * dt;
      block.y += block.vy * dt;
      block.turn += block.vt * dt;
      const low = Math.max.apply(null, block.points.map(function(p) {
        return Math.sin(block.turn) * (p[0] - block.m[0]) + Math.cos(block.turn) * (p[1] - block.m[1]);
      })) + block.m[1] + block.y;
      if (pull && low > floor) {
        block.y -= low - floor;
        if (block.vy > apart.size * 0.5) {
          block.bumps += 1;
          sound(floats ? 'splash' : 'thud', 1);
          if (block.bumps === 1) emit('puff', [n.x + (block.m[0] + block.x - n.pivot[0]) * n.scale, ground], { n: 2 });
        }
        block.vy *= -0.38;
        block.vx *= 0.6;
        block.vt = block.vt * 0.3 + block.vx / apart.size * 1.5;
        if (floats) block.vy = -apart.size * 0.16;
        else if (Math.abs(block.vy) < apart.size * 0.25) block.vy = 0;
      }
      const x = block.m[0] + block.x;
      if (x < left + block.reach && block.vx < 0 || x > right - block.reach && block.vx > 0) block.vx *= -0.7;
      if (!pull && (block.y + block.m[1] < (0 - n.y) / n.scale + n.pivot[1] + block.reach && block.vy < 0)) block.vy *= -0.7;
    });
    if (apart.age > 5) putBack();
  }

  function putBack() {
    const apart = show.apart;
    if (apart.joining) return;
    apart.joining = 0.001;
    apart.blocks.forEach(function(block) { block.from = [block.x, block.y, block.turn]; });
    sound('whoosh');
  }

  function blockOf(part) {
    if (typeof part.on === 'number') return show.apart.blocks[part.on];
    const points = part.at ? [part.at] : part.strokes[0].points;
    const m = points.reduce(function(sum, p) { return [sum[0] + p[0] / points.length, sum[1] + p[1] / points.length]; }, [0, 0]);
    return show.apart.blocks.slice().sort(function(a, b) {
      return Math.hypot(a.m[0] - m[0], a.m[1] - m[1]) - Math.hypot(b.m[0] - m[0], b.m[1] - m[1]);
    })[0];
  }

  function tumbled(q, part) {
    if (!show.apart) return q;
    const block = blockOf(part);
    const c = Math.cos(block.turn);
    const s = Math.sin(block.turn);
    const dx = q[0] - block.m[0];
    const dy = q[1] - block.m[1];
    return [block.m[0] + block.x + dx * c - dy * s, block.m[1] + block.y + dx * s + dy * c];
  }

  function tricked(p) {
    const plan = ALIVE_TRICKS[show.figure.key];
    if (!(show.trick > 0) || !plan.bend) return p;
    const box = show.figure.box;
    const q = plan.bend([(p[0] - box.x) / box.w, (p[1] - box.y) / box.h], plan.tuck(1 - show.trick));
    return [box.x + q[0] * box.w, box.y + q[1] * box.h];
  }

  function drawPeek(ctx) {
    const plan = ALIVE_TRICKS[show.figure.key];
    if (!(show.trick > 0) || !plan.peek || !show.figure.chimney) return;
    const n = show.now;
    const up = plan.peek(1 - show.trick);
    const at = toScreen(show.figure.chimney);
    const r = n.size * 0.115;
    const y = at[1] + r * 1.4 - up * r * 1.95;
    ctx.save();
    ctx.lineWidth = r * 0.12;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ALIVE_INK;
    ctx.fillStyle = '#ffb74d';
    ctx.beginPath();
    [[-1, 1], [1, -1]].forEach(function(side) {
      ctx.moveTo(at[0] + side[0] * r * 0.95, y - r * 0.2);
      ctx.lineTo(at[0] + side[0] * r * 0.95, y - r * 1.4);
      ctx.lineTo(at[0] + side[0] * r * 0.2, y - r * 0.9);
      ctx.closePath();
    });
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(at[0], y, r * 1.08, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    [-1, 1].forEach(function(side) {
      ctx.save();
      ctx.translate(at[0] + side * r * 0.42, y - r * 0.12);
      paintAliveEye(ctx, r * 0.26, 1, [0, 0]);
      ctx.restore();
    });
    ctx.fillStyle = '#e57373';
    ctx.beginPath();
    ctx.ellipse(at[0], y + r * 0.28, r * 0.14, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    ctx.arc(at[0], y + r * 0.34, r * 0.3, 0.3, Math.PI - 0.3);
    ctx.stroke();
    ctx.restore();
  }

  function drawTrickBit(ctx, bit, u) {
    ctx.save();
    ctx.translate(bit.x, bit.y);
    if (bit.kind === 'bigbubble') {
      const r = bit.r * (0.12 + aliveEase(u) * 0.88);
      ctx.globalAlpha = 1;
      ctx.translate(r * (show.figure.faces || 1), 0);
      ctx.fillStyle = 'rgba(225, 245, 254, 0.4)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, r * 0.05);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, Math.PI * 1.1, Math.PI * 1.45);
      ctx.lineWidth = r * 0.1;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (bit.kind === 'goldstar') {
      ctx.rotate(bit.spin + bit.age * 5);
      ctx.fillStyle = bit.color;
      ctx.strokeStyle = '#ff8f00';
      ctx.lineWidth = bit.r * 0.14;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const reach = i % 2 ? bit.r * 0.5 : bit.r;
        ctx.lineTo(Math.sin(i * Math.PI / 5) * reach, -Math.cos(i * Math.PI / 5) * reach);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (bit.kind === 'mini') {
      const flap = 0.35 + Math.abs(Math.sin(bit.age * 14 + bit.r)) * 0.65;
      ctx.rotate(Math.sin(bit.age * 3 + bit.vx) * 0.4);
      ctx.fillStyle = bit.color;
      ctx.strokeStyle = ALIVE_INK;
      ctx.lineWidth = bit.r * 0.09;
      [-1, 1].forEach(function(side) {
        ctx.beginPath();
        ctx.ellipse(side * bit.r * 0.55 * flap, -bit.r * 0.3, bit.r * 0.55 * flap, bit.r * 0.55, 0, 0, Math.PI * 2);
        ctx.ellipse(side * bit.r * 0.42 * flap, bit.r * 0.42, bit.r * 0.4 * flap, bit.r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.fillStyle = '#5d4037';
      ctx.beginPath();
      ctx.ellipse(0, 0, bit.r * 0.13, bit.r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (bit.kind === 'ring') {
      const r = bit.r * (1 + u * 1.8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = r * 0.5 * (1 - u * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (bit.kind === 'egg') {
      drawEgg(ctx, bit);
    } else {
      ctx.fillStyle = bit.kind === 'ink' ? '#311b4f' : bit.kind === 'snow' ? '#ffffff' : bit.kind === 'ball' ? bit.color : '#e1f5fe';
      ctx.beginPath();
      ctx.arc(0, 0, bit.r * (bit.kind === 'ink' ? 0.5 + u : 1), 0, Math.PI * 2);
      ctx.fill();
      if (bit.kind === 'ball' || bit.kind === 'drop') {
        ctx.strokeStyle = bit.kind === 'ball' ? ALIVE_INK : '#4fc3f7';
        ctx.lineWidth = bit.r * 0.16;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawEgg(ctx, bit) {
    const r = bit.r;
    ctx.strokeStyle = ALIVE_INK;
    ctx.lineWidth = r * 0.1;
    if (!bit.hatched) {
      const wobble = bit.landed ? Math.sin(bit.age * 40) * 0.2 : bit.vx / show.now.size * bit.age * 3;
      ctx.rotate(wobble);
      ctx.fillStyle = '#fff8e1';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.76, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return;
    }
    const since = bit.age - bit.landed - 0.5;
    ctx.translate(0, -Math.abs(Math.sin(since * 7)) * r * 0.9);
    ctx.fillStyle = '#ff9800';
    ctx.fillRect(-r * 0.3, r * 0.6, r * 0.12, r * 0.4);
    ctx.fillRect(r * 0.18, r * 0.6, r * 0.12, r * 0.4);
    ctx.fillStyle = '#ffeb3b';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff9800';
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, r * 0.08);
    ctx.lineTo(r * 0.16, r * 0.08);
    ctx.lineTo(0, r * 0.34);
    ctx.fill();
    [-1, 1].forEach(function(side) {
      ctx.save();
      ctx.translate(side * r * 0.32, -r * 0.14);
      paintAliveEye(ctx, r * 0.18, 1, [0, 0]);
      ctx.restore();
    });
  }

  function drawBits(ctx) {
    show.bits.forEach(function(bit) {
      const u = bit.age / bit.life;
      ctx.globalAlpha = Math.min(1, (1 - u) * 2);
      if (TRICK_BITS.indexOf(bit.kind) >= 0) {
        drawTrickBit(ctx, bit, u);
      } else if (bit.kind === 'bubble') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = Math.max(1.5, bit.r * 0.18);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(bit.x + Math.sin(bit.age * 6 + bit.r) * bit.r * 0.6, bit.y, bit.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (bit.kind === 'heart') {
        drawHeart(ctx, bit.x, bit.y, bit.r * (0.6 + alivePop(u * 3) * 0.5), '#f06292');
      } else if (bit.kind === 'spark') {
        drawSpark(ctx, bit.x, bit.y, bit.r * Math.sin(u * Math.PI) * 1.4, bit.color || '#ffffff');
      } else if (bit.kind === 'flame') {
        ctx.fillStyle = u < 0.35 ? '#fff176' : u < 0.7 ? '#ffb300' : '#ff7043';
        ctx.beginPath();
        ctx.arc(bit.x, bit.y, bit.r * (1.2 - u * 0.8), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha *= bit.kind === 'smoke' ? 0.6 : 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bit.x, bit.y, bit.r * (0.6 + u), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
  }

  function trace(ctx, part, strength) {
    const bones = show.figure.bones || [];
    ctx.beginPath();
    part.strokes.forEach(function(stroke) {
      stroke.points.forEach(function(p, i) {
        const q = tumbled(bendPoint(tricked(p), part.on, bones, show.clock, show.apart ? 0 : strength), part);
        if (i) ctx.lineTo(q[0], q[1]);
        else ctx.moveTo(q[0], q[1]);
      });
      if (stroke.closed) ctx.closePath();
    });
  }

  function drawFigure(ctx) {
    const figure = show.figure;
    const n = show.now;
    const loose = show.apart ? show.apart.loose : 0;
    const melt = aliveEase(show.age / ALIVE_MELT_SECONDS) * (1 - loose);
    const strength = aliveEase((show.age - 0.7) / 0.7);
    const ink = figure.ink || Math.max(figure.box.w, figure.box.h) * 0.024;
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.rotate(n.turn);
    if (n.spin) {
      const lift = (figure.box.y + figure.box.h / 2 - n.pivot[1]) * n.scale;
      ctx.translate(0, lift);
      ctx.rotate(n.spin);
      ctx.translate(0, -lift);
    }
    ctx.scale(n.scale * n.sx, n.scale * n.sy);
    ctx.translate(-n.pivot[0], -n.pivot[1]);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // One line around the whole picture: every part's edge first, then every
    // part's color over the inside half of it.
    const body = show.parts.filter(function(part) { return !part.detail; });
    const grown = aliveEase((show.age - 0.35) / 0.5);
    function edge(part) {
      if (part.late && grown === 0) return;
      trace(ctx, part, strength);
      ctx.strokeStyle = ALIVE_INK;
      ctx.lineWidth = ink * 2;
      ctx.globalAlpha = part.late ? grown : figure.inked ? 1 : Math.max(melt, loose);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    body.forEach(function(part) { if (!part.front) edge(part); });
    body.forEach(function(part) {
      if (part.late && grown === 0) return;
      if (part.front) edge(part);
      ctx.globalAlpha = part.late ? grown : 1;
      trace(ctx, part, strength);
      const plain = part.coat ? mixHexColors(part.fill, part.coat, melt) : part.fill;
      const color = show.dyed || plain;
      ctx.fillStyle = color;
      ctx.fill();
      // The seam between two pieces closes as the color spreads over it.
      ctx.strokeStyle = color;
      ctx.lineWidth = ink * 0.5 * melt;
      if (melt > 0) ctx.stroke();
      ctx.globalAlpha = 1;
    });

    const arrive = Math.max(0, Math.min(1, (show.age - 0.55) / 0.5)) * (1 - loose);
    if (arrive > 0) {
      ctx.globalAlpha = arrive;
      show.parts.forEach(function(part) {
        if (!part.detail) return;
        trace(ctx, part, strength);
        if (part.fill) {
          ctx.fillStyle = part.lit ? mixHexColors(part.fill, part.lit, lightOf(part)) : part.fill;
          ctx.fill();
        }
        if (part.line) {
          ctx.strokeStyle = part.line;
          ctx.lineWidth = (part.w || 1) * ink;
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
      (figure.eyes || []).forEach(function(eye) { drawEye(ctx, eye, strength, alivePop((show.age - 0.75) / 0.45)); });
    }
    ctx.restore();
  }

  // Lights on a tree take turns once they are on.
  function lightOf(part) {
    if (part.blinks == null) return show.light;
    const on = Math.max(0, Math.min(1, show.light * 6 - part.blinks));
    return on * (0.6 + 0.4 * Math.sin(show.age * 5 + part.blinks * 2));
  }

  function drawEye(ctx, eye, strength, size) {
    if (size <= 0) return;
    const hidden = show.trick > 0 && ALIVE_TRICKS[show.figure.key].hides ? 1 - ALIVE_TRICKS[show.figure.key].tuck(1 - show.trick) : 1;
    if (hidden < 0.2) return;
    const at = tumbled(bendPoint(tricked(eye.at), eye.on, show.figure.bones || [], show.clock, show.apart ? 0 : strength), eye);
    const r = eye.r * size;
    const happy = show.trick > 0 && !show.apart;
    const open = happy ? 0 : show.blinked > 0 ? 0.12 : 1;
    ctx.save();
    ctx.translate(at[0], at[1]);
    paintAliveEye(ctx, r, open, [(show.figure.faces || 1) * r * 0.24 + Math.sin(show.age * 1.1) * r * 0.16, Math.sin(show.age * 0.7) * r * 0.14]);
    ctx.restore();
  }

  function draw(ctx, w, h, dim) {
    if (!show || !show.now) return;
    const place = show.figure.place;
    ctx.save();
    if (show.quake > 0) {
      ctx.translate(w / 2 + Math.sin(show.age * 91) * h * 0.012, h / 2 + Math.cos(show.age * 77) * h * 0.012);
      ctx.scale(1.03, 1.03);
      ctx.translate(-w / 2, -h / 2);
    }
    const open = aliveEase((show.age - 0.1) / ALIVE_OPEN_SECONDS);
    if (open > 0) {
      ctx.save();
      if (open < 1) {
        ctx.beginPath();
        ctx.arc(show.now.x, show.now.y - (ALIVE_PLACES[place].feet ? show.now.size * 0.4 : 0), open * Math.hypot(w, h), 0, Math.PI * 2);
        ctx.clip();
      }
      ALIVE_SCENES[place](ctx, w, h, show.age + show.dots, show.scroll);
      if (dim) {
        ctx.fillStyle = 'rgba(8, 14, 32, 0.34)';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }
    const flying = show.figure.act === 'launch' || show.trick > 0 && ALIVE_TRICKS[show.figure.key].behind;
    if (flying) drawBits(ctx);
    drawPeek(ctx);
    drawFigure(ctx);
    if (!flying) drawBits(ctx);
    if (open >= 1 && ALIVE_FRONTS[place]) ALIVE_FRONTS[place](ctx, w, h, show.age + show.dots);
    ctx.restore();
  }

  function poke(x, y) {
    if (!show || !show.now || show.age < ALIVE_OPEN_SECONDS) return false;
    const n = show.now;
    if (show.apart) {
      show.rested = 0;
      if (show.apart.age > 0.45) putBack();
      return true;
    }
    const middle = ALIVE_PLACES[show.figure.place].feet ? n.y - n.size * 0.4 : n.y;
    if (Math.hypot(x - n.x, y - middle) > n.size * 0.9) return false;
    show.rested = 0;
    if (show.figure.blocks) {
      knockDown([x, y]);
      return true;
    }
    if (show.trick > 0.12) {
      emit('love', [x, y], { n: 2 });
      sound('pop');
      return true;
    }
    doTrick();
    return true;
  }

  return {
    start: start,
    stop: stop,
    step: step,
    draw: draw,
    poke: poke,
    sound: sound,
    isOn: function() { return !!show; },
    box: function() {
      const box = show.figure.box;
      const corners = [toScreen([box.x, box.y + box.h / 2]), toScreen([box.x + box.w, box.y + box.h / 2])];
      return { left: Math.min(corners[0][0], corners[1][0]), right: Math.max(corners[0][0], corners[1][0]) };
    },
    isPlayingWithHer: function() { return !!show && isPlayingWithHer(); },
    isApart: function() { return !!show && !!show.apart; },
    // Until its scene has opened all the way, the board still shows around it.
    isOpen: function() { return !!show && show.age > ALIVE_OPEN_SECONDS + 0.1; },
    isOver: function() { return !!show && show.rested > ALIVE_REST_SECONDS; }
  };
}

function paintAliveEye(ctx, r, open, look) {
  if (open === 0) {
    ctx.strokeStyle = ALIVE_EYE_INK;
    ctx.lineWidth = r * 0.4;
    ctx.beginPath();
    ctx.arc(0, r * 0.4, r * 0.8, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    return;
  }
  ctx.save();
  ctx.scale(1, open);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = ALIVE_EYE_INK;
  ctx.lineWidth = r * 0.22;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ALIVE_EYE_INK;
  ctx.beginPath();
  ctx.arc(look[0], look[1], r * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(look[0] - r * 0.2, look[1] - r * 0.24, r * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeart(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.8, y - r * 1.2, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.8, y - r * 1.2, x + r * 1.6, y - r * 0.1, x, y + r);
  ctx.fill();
}

function drawSpark(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const d = i % 2 ? r * 0.35 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.fill();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    pathPoints,
    bendPoint,
    mixHexColors,
    madeName,
    ALIVE_ACTS,
    ALIVE_PLACES,
    ALIVE_SCENES
  };
}
