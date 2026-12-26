const GARDEN_HEAVEN = ['#5ec6f5', '#d9f3ff'];
const GARDEN_LAND = ['#a5dc86', '#96d478', '#8acb6a', '#7cc25c'];
const GARDEN_PATH = '#eadfb0';
const GARDEN_NIGHT = '#16224f';
const GARDEN_FENCE_TALL = 66;
const GARDEN_WOOD = ['#ecbd85', '#d29a5c', '#8a5a35'];
const GARDEN_SOIL = ['#9a6743', '#74482f', '#5a3826'];
const GARDEN_PETALS = ['#f06292', '#ffd54f', '#ba68c8', '#ffffff', '#ff8a65'];

function gardenFlower(ctx, x, y, tall, color, turn) {
  ctx.strokeStyle = '#558b2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 2, y - tall * 0.55, x, y - tall);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 0.4 + turn;
    ctx.moveTo(x + Math.cos(a) * 7 + 6, y - tall + Math.sin(a) * 7);
    ctx.arc(x + Math.cos(a) * 7, y - tall + Math.sin(a) * 7, 6, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = '#ffb300';
  ctx.beginPath();
  ctx.arc(x, y - tall, 4, 0, Math.PI * 2);
  ctx.fill();
}

function gardenPost(ctx, x, base, top, half, lean, dim) {
  const wood = ctx.createLinearGradient(x - half, 0, x + half, 0);
  wood.addColorStop(0, dim(GARDEN_WOOD[0]));
  wood.addColorStop(1, dim(GARDEN_WOOD[1]));
  ctx.beginPath();
  ctx.moveTo(x - half, base);
  ctx.lineTo(x - half + lean, top + half);
  ctx.arc(x + lean, top + half, half, Math.PI, 0);
  ctx.lineTo(x + half, base);
  ctx.closePath();
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.stroke();
  if (SEASON.frost) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + lean, top + half + 1, half + 2, Math.PI * 1.02, -0.02);
    ctx.quadraticCurveTo(x + lean, top + half * 1.5, x + lean - half - 2, top + half);
    ctx.fill();
  }
}

function gardenRail(ctx, x0, x1, y, dim) {
  const sag = (x1 - x0) * 0.04;
  ctx.beginPath();
  ctx.moveTo(x0, y - 4.5);
  ctx.quadraticCurveTo((x0 + x1) / 2, y - 4.5 + sag, x1, y - 4.5);
  ctx.lineTo(x1, y + 4.5);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + 4.5 + sag, x0, y + 4.5);
  ctx.closePath();
  ctx.fillStyle = dim(GARDEN_WOOD[1]);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = SEASON.frost ? '#ffffff' : 'rgba(255, 240, 210, 0.7)';
  ctx.lineWidth = SEASON.frost ? 3.5 : 2;
  ctx.beginPath();
  ctx.moveTo(x0 + 3, y - 4);
  ctx.quadraticCurveTo((x0 + x1) / 2, y - 4 + sag, x1 - 3, y - 4);
  ctx.stroke();
  ctx.restore();
}

function paintGardenFence(ctx, view, fence, night, dim) {
  const base = fence.y;
  const top = base - GARDEN_FENCE_TALL;
  const posts = [];
  for (let x = fence.from - Math.ceil((fence.from - view.left) / fence.step) * fence.step; x <= view.right + fence.step; x += fence.step) {
    if (x > fence.gap[0] - fence.step * 0.4 && x < fence.gap[1] + fence.step * 0.4) continue;
    posts.push(x);
  }
  const ends = [fence.gap[0], fence.gap[1]];
  const all = posts.concat(ends).sort(function(a, b) { return a - b; });
  ctx.save();
  all.forEach(function(x) {
    const shade = ctx.createRadialGradient(x + 6, base + 2, 0, x + 6, base + 2, 22);
    shade.addColorStop(0, 'rgba(40, 60, 20, 0.3)');
    shade.addColorStop(1, 'rgba(40, 60, 20, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - 18, base - 8, 48, 20);
  });
  ctx.strokeStyle = dim(GARDEN_WOOD[2]);
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  all.forEach(function(x, i) {
    const next = all[i + 1];
    if (next === undefined || (x === fence.gap[0] && next === fence.gap[1])) return;
    gardenRail(ctx, x, next, base - 46, dim);
    gardenRail(ctx, x, next, base - 22, dim);
  });
  all.forEach(function(x, i) {
    const gate = ends.indexOf(x) >= 0;
    gardenPost(ctx, x, base + 4, gate ? top - 12 : top, gate ? 9 : 7, ((i * 37) % 7 - 3) * 0.5, dim);
  });
  fence.beds.forEach(function(bed) {
    const soil = ctx.createLinearGradient(0, base - 8, 0, base + 22);
    soil.addColorStop(0, dim(SEASON.frost ? '#ffffff' : GARDEN_SOIL[0]));
    soil.addColorStop(1, dim(SEASON.frost ? '#e3edf6' : GARDEN_SOIL[1]));
    ctx.beginPath();
    ctx.moveTo(bed[0], base + 20);
    for (let x = bed[0]; x < bed[1]; x += 30) ctx.quadraticCurveTo(x + 15, base - 10 - (x / 30 % 2) * 3, Math.min(bed[1], x + 30), base - 2);
    ctx.quadraticCurveTo(bed[1] + 10, base + 14, bed[1] - 6, base + 22);
    ctx.quadraticCurveTo((bed[0] + bed[1]) / 2, base + 30, bed[0] + 6, base + 22);
    ctx.quadraticCurveTo(bed[0] - 10, base + 14, bed[0], base + 20);
    ctx.closePath();
    ctx.fillStyle = soil;
    ctx.strokeStyle = dim(SEASON.frost ? '#b9cbdc' : GARDEN_SOIL[2]);
    ctx.fill();
    ctx.stroke();
    if (SEASON.land) return;
    ctx.globalAlpha = 1 - night * 0.55;
    for (let x = bed[0] + 14, i = 0; x < bed[1] - 8; x += 24, i++) {
      ctx.fillStyle = dim('#66bb6a');
      ctx.beginPath();
      ctx.ellipse(x - 5, base + 2, 7, 3.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(x + 5, base + 2, 7, 3.5, 0.5, 0, Math.PI * 2);
      ctx.fill();
      gardenFlower(ctx, x, base + 4, 20 + (i * 7) % 12, GARDEN_PETALS[i % GARDEN_PETALS.length], i);
    }
    ctx.globalAlpha = 1;
  });
  ctx.restore();
}

function paintGarden(ctx, view, night, look) {
  const span = view.right - view.left;
  const dim = function(color) { return night ? mixHexColors(color, GARDEN_NIGHT, night * 0.62) : color; };
  const heaven = SEASON.heaven || GARDEN_HEAVEN;
  const land = SEASON.land || GARDEN_LAND;
  const path = SEASON.path || GARDEN_PATH;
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
  if (look.tree) home('tree', look.tree);
  if (look.house) home('house', look.house);
  hill(look.horizon + 24, 12, 2.4, dim(land[1]));
  if (look.path) {
    ctx.fillStyle = dim(path);
    ctx.beginPath();
    ctx.moveTo(look.path[0][0] - 8, look.path[0][1]);
    ctx.bezierCurveTo(look.path[1][0] - 30, look.path[1][1], look.path[2][0] - 90, look.path[2][1], look.path[3][0] - 110, view.bottom + 10);
    ctx.lineTo(look.path[3][0] + 110, view.bottom + 10);
    ctx.bezierCurveTo(look.path[2][0] + 90, look.path[2][1], look.path[1][0] + 30, look.path[1][1], look.path[0][0] + 8, look.path[0][1]);
    ctx.closePath();
    ctx.fill();
  }
  hill(look.front, 10, 4.2, dim(land[2]));
  if (look.path) {
    ctx.fillStyle = dim(path);
    ctx.beginPath();
    ctx.moveTo(look.path[2][0] - 80, look.front + 30);
    ctx.bezierCurveTo(look.path[2][0] - 90, look.front + 120, look.path[3][0] - 100, view.bottom - 60, look.path[3][0] - 110, view.bottom + 10);
    ctx.lineTo(look.path[3][0] + 110, view.bottom + 10);
    ctx.bezierCurveTo(look.path[3][0] + 100, view.bottom - 60, look.path[2][0] + 90, look.front + 120, look.path[2][0] + 80, look.front + 30);
    ctx.closePath();
    ctx.fill();
  }
  if (look.fence) paintGardenFence(ctx, view, look.fence, night, dim);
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
    look.flowers.forEach(function(p, i) { gardenFlower(ctx, p[0], p[1], 22, GARDEN_PETALS[i % GARDEN_PETALS.length], i); });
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
}
