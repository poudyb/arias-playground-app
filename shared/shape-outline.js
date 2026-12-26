const ROUND_STEPS = 72;
const STAR_WAIST = 0.5;

function spokes(count, reach) {
  const points = [];
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / count;
    points.push([Math.cos(a) * reach(i), Math.sin(a) * reach(i)]);
  }
  return points;
}

function boundsOf(points) {
  const xs = points.map(function(p) { return p[0]; });
  const ys = points.map(function(p) { return p[1]; });
  const left = Math.min.apply(null, xs);
  const top = Math.min.apply(null, ys);
  return { left: left, top: top, w: Math.max.apply(null, xs) - left, h: Math.max.apply(null, ys) - top };
}

function centroidOf(points) {
  let area = 0;
  let x = 0;
  let y = 0;
  points.forEach(function(p, i) {
    const q = points[(i + 1) % points.length];
    const cross = p[0] * q[1] - q[0] * p[1];
    area += cross;
    x += (p[0] + q[0]) * cross;
    y += (p[1] + q[1]) * cross;
  });
  return [x / (3 * area), y / (3 * area)];
}

function fitInBox(points, w, h) {
  const b = boundsOf(points);
  const scale = Math.min(w / b.w, h / b.h);
  const mx = b.left + b.w / 2;
  const my = b.top + b.h / 2;
  return points.map(function(p) { return [(p[0] - mx) * scale, (p[1] - my) * scale]; });
}

function roundOutline(w, h) {
  const points = [];
  for (let i = 0; i < ROUND_STEPS; i++) {
    const a = (2 * Math.PI * i) / ROUND_STEPS;
    points.push([Math.cos(a) * w / 2, Math.sin(a) * h / 2]);
  }
  return points;
}

function heartCurve() {
  const points = [];
  for (let i = 0; i < ROUND_STEPS; i++) {
    const t = (2 * Math.PI * i) / ROUND_STEPS;
    points.push([
      16 * Math.pow(Math.sin(t), 3),
      -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
    ]);
  }
  return points;
}

function requireEqualSides(kind, w, h) {
  if (Math.abs(w - h) > 1e-9) throw new Error('A ' + kind + ' is as wide as it is tall, not ' + w + ' by ' + h);
}

function uprightOutline(kind, w, h) {
  switch (kind) {
    case 'circle':
      requireEqualSides(kind, w, h);
      return roundOutline(w, h);
    case 'oval':
      return roundOutline(w, h);
    case 'square':
      requireEqualSides(kind, w, h);
      return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    case 'rectangle':
      return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    case 'triangle':
      return [[0, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    case 'diamond':
      return [[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]];
    case 'star':
      return fitInBox(spokes(10, function(i) { return i % 2 ? STAR_WAIST : 1; }), w, h);
    case 'pentagon':
      return fitInBox(spokes(5, function() { return 1; }), w, h);
    case 'hexagon':
      return fitInBox(spokes(6, function() { return 1; }), w, h);
    case 'heart':
      return fitInBox(heartCurve(), w, h);
    default:
      throw new Error('No outline for a shape called ' + kind);
  }
}

function turnPoints(points, degrees) {
  if (!degrees) return points;
  const a = degrees * Math.PI / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const mx = points.reduce(function(sum, p) { return sum + p[0]; }, 0) / points.length;
  const my = points.reduce(function(sum, p) { return sum + p[1]; }, 0) / points.length;
  return points.map(function(p) {
    const x = p[0] - mx;
    const y = p[1] - my;
    return [mx + x * c - y * s, my + x * s + y * c];
  });
}

function shapeOutline(kind, w, h, turn) {
  return turnPoints(uprightOutline(kind, w, h), turn || 0);
}

function distanceToOutline(points, x, y) {
  let inside = false;
  let nearest = Infinity;
  points.forEach(function(p, i) {
    const q = points[(i + 1) % points.length];
    if ((p[1] > y) !== (q[1] > y) && x < (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]) + p[0]) inside = !inside;
    const long = Math.pow(q[0] - p[0], 2) + Math.pow(q[1] - p[1], 2);
    const t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (y - p[1]) * (q[1] - p[1])) / long));
    nearest = Math.min(nearest, Math.hypot(p[0] + (q[0] - p[0]) * t - x, p[1] + (q[1] - p[1]) * t - y));
  });
  return inside ? 0 : nearest;
}

function outlinePath(points, x, y) {
  return points.map(function(p, i) {
    return (i ? 'L' : 'M') + (p[0] + x).toFixed(1) + ' ' + (p[1] + y).toFixed(1);
  }).join(' ') + ' Z';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { shapeOutline, outlinePath, boundsOf, centroidOf, turnPoints, distanceToOutline };
}
