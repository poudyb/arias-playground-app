const GARDEN_HEAVEN = ['#5ec6f5', '#d9f3ff'];
const GARDEN_LAND = ['#a5dc86', '#96d478', '#8acb6a', '#7cc25c'];
const GARDEN_PATH = '#eadfb0';
const GARDEN_NIGHT = '#16224f';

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
}
