function tracePolygon(ctx, points) {
  ctx.beginPath();
  points.forEach(function(p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
  ctx.closePath();
}

function drawRounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function signedAreaOf(points) {
  let sum = 0;
  points.forEach(function(p, i) {
    const q = points[(i + 1) % points.length];
    sum += p[0] * q[1] - q[0] * p[1];
  });
  return sum / 2;
}

function insetPolygon(points, by) {
  const turn = signedAreaOf(points) < 0 ? -1 : 1;
  const n = points.length;
  const lines = points.map(function(p, i) {
    const q = points[(i + 1) % n];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = -(q[1] - p[1]) / long * turn;
    const ny = (q[0] - p[0]) / long * turn;
    return { x: p[0] + nx * by, y: p[1] + ny * by, dx: q[0] - p[0], dy: q[1] - p[1], nx: nx, ny: ny };
  });
  return {
    normals: lines,
    points: lines.map(function(b, i) {
      const a = lines[(i + n - 1) % n];
      const cross = a.dx * b.dy - a.dy * b.dx;
      if (Math.abs(cross) < 1e-6) return [b.x, b.y];
      const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / cross;
      return [a.x + a.dx * t, a.y + a.dy * t];
    })
  };
}

function paintBlock(ctx, points, color, u) {
  ctx.lineJoin = 'round';
  tracePolygon(ctx, points);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, u * 0.03);
  ctx.stroke();
  const inner = insetPolygon(points, u * 0.085);
  points.forEach(function(a, i) {
    const b = points[(i + 1) % points.length];
    const light = (inner.normals[i].nx * 0.55 + inner.normals[i].ny * 0.83);
    ctx.fillStyle = light > 0 ? 'rgba(255, 255, 255, ' + light * 0.5 + ')' : 'rgba(0, 0, 0, ' + -light * 0.24 + ')';
    tracePolygon(ctx, [a, b, inner.points[(i + 1) % points.length], inner.points[i]]);
    ctx.fill();
  });
  const xs = points.map(function(p) { return p[0]; });
  const ys = points.map(function(p) { return p[1]; });
  const left = Math.min.apply(null, xs);
  const top = Math.min.apply(null, ys);
  const shine = ctx.createLinearGradient(left, top, left + (Math.max.apply(null, xs) - left) * 0.7, Math.max.apply(null, ys));
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  shine.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
  shine.addColorStop(1, 'rgba(0, 0, 0, 0.06)');
  ctx.fillStyle = shine;
  tracePolygon(ctx, inner.points);
  ctx.fill();
}
