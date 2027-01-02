// The drawings the holidays are made of. Each takes a canvas context and draws
// around the point it is given, in px unless it says otherwise. shared/season.js
// decides where they go.
const SEASON_ART = (function() {
  const TAU = Math.PI * 2;

  function mix(a, b, f) {
    const x = parseInt(a.slice(1), 16);
    const y = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map(function(at) {
      const v = Math.round((x >> at & 255) + ((y >> at & 255) - (x >> at & 255)) * f);
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('');
  }

  // The same "random" numbers every time, so a scene keeps its shape.
  function dice(seed) {
    let at = seed * 7919 % 2147483646 + 1;
    return function() { at = at * 16807 % 2147483647; return at / 2147483647; };
  }

  function dot(c, x, y, r, color, ry) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, ry || r, 0, 0, TAU);
    c.fill();
  }

  function line(c, points, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    points.forEach(function(p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
    c.stroke();
  }

  function shape(c, points, color) {
    c.fillStyle = color;
    c.beginPath();
    points.forEach(function(p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
    c.closePath();
    c.fill();
  }

  function box(c, x, y, w, h, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
    c.fill();
  }

  function at(c, x, y, size, turn, draw) {
    c.save();
    c.translate(x, y);
    if (turn) c.rotate(turn);
    c.scale(size, size);
    draw();
    c.restore();
  }

  // ---- Winter -----------------------------------------------------------------------

  // A six-armed flake, `r` from its middle to its tips.
  function snowflake(c, x, y, r, color, turn, width) {
    at(c, x, y, r, turn || 0, function() {
      c.strokeStyle = color;
      c.lineWidth = width || 0.14;
      c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        const go = function(d, side, out) {
          c.moveTo(Math.cos(a) * d, Math.sin(a) * d);
          c.lineTo(Math.cos(a) * d + Math.cos(a + side) * out, Math.sin(a) * d + Math.sin(a + side) * out);
        };
        go(0, 0, 1);
        go(0.55, 0.95, 0.34);
        go(0.55, -0.95, 0.34);
      }
      c.stroke();
    });
  }

  // Standing on (x, y), `h` tall. With `lights` it is the Christmas tree, and the
  // bulbs' places come back so that they can twinkle.
  function pine(c, x, y, h, options) {
    const o = options || {};
    const green = o.green || '#2f7d57';
    const dark = mix(green, '#0c3327', 0.4);
    const w = h * 0.62;
    const bulbs = [];
    box(c, x - h * 0.04, y - h * 0.14, h * 0.08, h * 0.15, h * 0.01, o.trunk || '#6d4a33');
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const top = y - h * (0.42 + i * 0.185);
      const low = y - h * (0.11 + i * 0.2);
      const half = w * (0.5 - i * 0.105);
      const lap = function(lift, color) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(x, top - h * 0.02);
        c.quadraticCurveTo(x + half * 0.42, low - h * 0.09, x + half, low - lift);
        const bumps = 4;
        for (let b = 0; b < bumps; b++) {
          const from = x + half - half * 2 * b / bumps;
          const to = x + half - half * 2 * (b + 1) / bumps;
          c.quadraticCurveTo((from + to) / 2, low - lift + h * 0.062, to, low - lift);
        }
        c.quadraticCurveTo(x - half * 0.42, low - h * 0.09, x, top - h * 0.02);
        c.fill();
      };
      lap(0, dark);
      lap(h * 0.018, green);
      if (o.snow !== false) {
        // Snow lies on each tier, thick at the edges.
        c.fillStyle = o.snowColor || '#ffffff';
        c.beginPath();
        c.moveTo(x, top - h * 0.03);
        c.quadraticCurveTo(x + half * 0.4, low - h * 0.1, x + half * 0.98, low - h * 0.025);
        c.quadraticCurveTo(x + half * 0.72, low - h * 0.032, x + half * 0.5, low - h * 0.062);
        c.quadraticCurveTo(x + half * 0.3, low - h * 0.045, x + half * 0.12, low - h * 0.125);
        c.quadraticCurveTo(x, low - h * 0.1, x - half * 0.16, low - h * 0.13);
        c.quadraticCurveTo(x - half * 0.36, low - h * 0.05, x - half * 0.56, low - h * 0.06);
        c.quadraticCurveTo(x - half * 0.76, low - h * 0.03, x - half * 0.98, low - h * 0.025);
        c.quadraticCurveTo(x - half * 0.4, low - h * 0.1, x, top - h * 0.03);
        c.fill();
      }
      if (o.lights) {
        c.strokeStyle = '#ffd54f';
        c.lineWidth = h * 0.012;
        c.beginPath();
        c.moveTo(x - half * 0.74, low - h * 0.055);
        c.quadraticCurveTo(x, low + h * 0.035, x + half * 0.7, low - h * 0.06);
        c.stroke();
        for (let b = 0; b < 5 - i; b++) {
          const f = 5 - i < 2 ? 0.5 : b / (4 - i);
          bulbs.push({ x: x + half * (f * 1.36 - 0.68), y: low - h * 0.052 + h * 0.047 * 4 * f * (1 - f) + h * 0.012, r: h * 0.024, color: o.lights[(b + i * 2) % o.lights.length] });
        }
      }
    }
    if (o.angel) angel(c, x, y - h * 0.905, h * 0.23);
    bulbs.forEach(function(b) { dot(c, b.x, b.y, b.r, b.color); dot(c, b.x - b.r * 0.3, b.y - b.r * 0.35, b.r * 0.3, 'rgba(255, 255, 255, 0.75)'); });
    return bulbs;
  }

  function angel(c, x, y, h) {
    at(c, x, y, h / 100, 0, function() {
      [-1, 1].forEach(function(side) {
        [[33, -73, 0.5], [31, -62, 0.8], [23, -54, 1.1]].forEach(function(feather) {
          c.fillStyle = side < 0 ? '#ffffff' : '#f1ece2';
          c.beginPath();
          c.ellipse(side * feather[0] * 0.58, feather[1], feather[0] * 0.5, 6.5, side * (feather[2] - 1.1), 0, TAU);
          c.fill();
        });
      });
      const skirt = function(top, low, waist, half, color) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(-waist, top);
        c.bezierCurveTo(-half * 0.72, top + 6, -half * 0.94, low - 20, -half, low);
        c.quadraticCurveTo(0, low + 9, half, low);
        c.bezierCurveTo(half * 0.94, low - 20, half * 0.72, top + 6, waist, top);
        c.fill();
      };
      const lit = c.createRadialGradient(0, -14, 3, 0, -14, 40);
      lit.addColorStop(0, '#ffffff');
      lit.addColorStop(0.4, '#fff3c9');
      lit.addColorStop(1, '#f1e0c2');
      skirt(-40, 0, 8, 31, lit);
      skirt(-50, -16, 7, 30, lit);
      c.strokeStyle = '#c9962f';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-30, -16);
      c.quadraticCurveTo(0, -7, 30, -16);
      c.stroke();
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-25, -25);
      c.bezierCurveTo(-18, -36, -14, -14, -5, -24);
      c.bezierCurveTo(3, -34, 8, -12, 15, -23);
      c.quadraticCurveTo(19, -30, 25, -26);
      c.stroke();
      [[-19, -22], [-10, -28], [0, -19], [9, -26], [19, -20]].forEach(function(leaf) { dot(c, leaf[0], leaf[1], 1.7, '#c9962f'); });
      box(c, -8, -64, 16, 17, 5, '#fff6e0');
      line(c, [[-6, -59], [-16, -54]], '#fff6e0', 7);
      line(c, [[6, -59], [15, -51]], '#f3e6cc', 7);
      dot(c, 17, -48.5, 2.6, '#fde0c8');
      dot(c, 0, -76, 12.5, '#e9a071');
      dot(c, -9.5, -66, 5, '#e9a071');
      dot(c, 9.5, -66, 5, '#e9a071');
      dot(c, 0, -74, 9, '#fde0c8');
      line(c, [[-9, -83], [0, -86.5], [9, -83]], '#d9a53a', 2.6);
      dot(c, -3.3, -74, 1.4, '#5a3418');
      dot(c, 3.3, -74, 1.4, '#5a3418');
      line(c, [[-17, -58], [-17, -70]], '#fff8e1', 3);
      dot(c, -17, -73, 3.6, '#ffd54f');
      for (let i = 0; i < 6; i++) dot(c, -17 + Math.cos(i * TAU / 6) * 5, -56 + Math.sin(i * TAU / 6) * 5, 3.6, i % 2 ? '#fff0c2' : '#f0d68c');
      dot(c, -17, -56, 2.4, '#a87722');
    });
  }

  function star(c, x, y, r, color, points) {
    const n = points || 5;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / n;
      const d = i % 2 ? r * 0.46 : r;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath();
    c.fill();
  }

  function foilStar(c) {
    c.lineJoin = 'round';
    c.strokeStyle = c.fillStyle = '#e39a1c';
    c.lineWidth = 0.34;
    star(c, 0, -0.5, 0.72, '#e39a1c');
    c.stroke();
    c.strokeStyle = '#ffd45e';
    c.lineWidth = 0.18;
    star(c, 0, -0.5, 0.68, '#ffd45e');
    c.stroke();
    line(c, [[-0.2, -0.72], [-0.05, -0.92]], 'rgba(255, 255, 255, 0.85)', 0.13);
  }

  function foilBalloon(c, color, isStar) {
    const dark = mix(color, '#2a1c66', 0.3);
    if (isStar) {
      c.lineJoin = 'round';
      star(c, 0, 0, 0.86, dark);
      c.strokeStyle = dark;
      c.lineWidth = 0.36;
      c.stroke();
      star(c, 0, -0.03, 0.84, color);
      c.strokeStyle = color;
      c.lineWidth = 0.2;
      c.stroke();
    } else {
      shape(c, [[-0.13, 1.16], [0.13, 1.16], [0, 0.9]], dark);
      dot(c, 0, 0, 0.84, dark, 1);
      dot(c, -0.04, -0.05, 0.76, color, 0.91);
    }
    dot(c, -0.32, -0.38, 0.13, 'rgba(255, 255, 255, 0.75)', 0.21);
  }

  const DIGITS = [
    'M0 -38C-24 -38 -24 38 0 38C24 38 24 -38 0 -38Z',
    'M-12 -24L3 -38L3 38',
    'M-20 -20C-18 -46 20 -44 19 -16C18 4 -14 20 -20 38L21 38',
    'M-18 -30C-4 -46 20 -38 17 -18C15 -4 2 -2 -4 -2C8 -2 21 4 20 19C18 42 -10 44 -20 28',
    'M10 38L10 -38L-22 16L23 16',
    'M18 -38L-14 -38L-17 -5C0 -14 21 -6 20 15C18 42 -10 44 -20 28',
    'M14 -38C-10 -24 -20 0 -18 18C-16 44 20 44 20 16C20 -6 -12 -8 -18 16',
    'M-20 -38L20 -38C8 -12 -4 10 -6 38',
    'M0 -2C-24 -8 -20 -38 0 -38C20 -38 24 -8 0 -2C-28 4 -24 38 0 38C24 38 28 4 0 -2Z',
    'M-14 38C10 24 20 0 18 -18C16 -44 -20 -44 -20 -16C-20 6 12 8 18 -16'
  ];

  function foilDigit(c, digit, x, y, h, color, turn) {
    at(c, x, y, h / 108, turn, function() {
      const path = new Path2D(DIGITS[digit]);
      c.lineCap = c.lineJoin = 'round';
      const shine = c.createLinearGradient(-30, -50, 30, 50);
      shine.addColorStop(0, mix(color, '#ffffff', 0.5));
      shine.addColorStop(0.45, color);
      shine.addColorStop(1, mix(color, '#b8600c', 0.4));
      [[mix(color, '#7a3d08', 0.62), 31], [shine, 25]].forEach(function(pen) {
        c.strokeStyle = pen[0];
        c.lineWidth = pen[1];
        c.stroke(path);
      });
      c.translate(-3.4, -4);
      c.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      c.lineWidth = 3.6;
      c.setLineDash([17, 30, 9, 44]);
      c.stroke(path);
    });
  }

  function snowman(c, x, y, h) {
    at(c, x, y, h / 100, 0, function() {
      const ball = function(cy, r) {
        const g = c.createRadialGradient(-r * 0.35, cy - r * 0.4, r * 0.1, 0, cy, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.7, '#f3f8fd');
        g.addColorStop(1, '#c6d9ec');
        dot(c, 0, cy, r, g);
      };
      dot(c, 0, 0, 30, 'rgba(70, 110, 150, 0.2)', 5);
      line(c, [[-19, -46], [-36, -58], [-42, -56]], '#6d4a33', 2.4);
      line(c, [[-36, -58], [-38, -65]], '#6d4a33', 2);
      line(c, [[19, -46], [35, -62], [42, -62]], '#6d4a33', 2.4);
      line(c, [[35, -62], [35, -70]], '#6d4a33', 2);
      ball(-21, 24);
      ball(-52, 18);
      ball(-75, 13.5);
      [-46, -54].forEach(function(cy) { dot(c, 0, cy, 1.9, '#37474f'); });
      c.fillStyle = '#d9343f';
      c.beginPath();
      c.moveTo(-14, -67);
      c.quadraticCurveTo(0, -58, 14, -67);
      c.lineTo(14, -61);
      c.quadraticCurveTo(0, -52, -14, -61);
      c.fill();
      shape(c, [[6, -60], [13, -61], [15, -42], [7, -41]], '#d9343f');
      line(c, [[7, -47], [14.4, -48]], '#ffffff', 2);
      dot(c, -5, -78, 1.7, '#37474f');
      dot(c, 5, -78, 1.7, '#37474f');
      [-6, -3, 0, 3, 6].forEach(function(dx) { dot(c, dx, -69.5 + (3 - Math.abs(dx) / 2) * 0.7, 0.9, '#37474f'); });
      shape(c, [[-1, -76], [13, -73], [-1, -72.4]], '#ff8f2e');
      box(c, -14, -88, 28, 4, 2, '#37474f');
      box(c, -9, -103, 18, 16, 2, '#37474f');
      box(c, -9, -92, 18, 4, 0.5, '#d9343f');
    });
  }

  function present(c, x, y, s, color, ribbon) {
    at(c, x, y, s / 40, 0, function() {
      box(c, -20, -32, 40, 32, 3, color);
      box(c, -22, -39, 44, 11, 3, mix(color, '#ffffff', 0.18));
      c.fillStyle = 'rgba(0, 0, 0, 0.1)';
      c.fillRect(-20, -28, 40, 2.5);
      c.fillStyle = ribbon;
      c.fillRect(-4, -39, 8, 39);
      [-1, 1].forEach(function(side) {
        c.beginPath();
        c.moveTo(0, -39);
        c.bezierCurveTo(side * 5, -56, side * 21, -54, side * 17, -44);
        c.quadraticCurveTo(side * 12, -37, 0, -39);
        c.fill();
      });
      dot(c, 0, -41, 4, mix(ribbon, '#ffffff', 0.35));
    });
  }

  function candyCane(c, x, y, h, turn) {
    at(c, x, y, h / 100, turn || 0, function() {
      const path = function() {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -74);
        c.arc(17, -74, 17, Math.PI, TAU + 0.35);
      };
      c.lineCap = 'round';
      c.lineWidth = 14;
      c.strokeStyle = '#b7c9d8';
      path();
      c.stroke();
      c.lineWidth = 12;
      c.strokeStyle = '#ffffff';
      path();
      c.stroke();
      c.lineCap = 'butt';
      c.strokeStyle = '#e02b3c';
      c.setLineDash([8, 9]);
      path();
      c.stroke();
      c.setLineDash([]);
    });
  }

  function holly(c, x, y, s) {
    at(c, x, y, s / 30, 0, function() {
      [-1, 1].forEach(function(side) {
        c.save();
        c.rotate(side * 0.35);
        c.fillStyle = side < 0 ? '#2e8b57' : '#237a4a';
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(side * 5, -7, side * 9, -5);
        c.quadraticCurveTo(side * 13, -10, side * 17, -5);
        c.quadraticCurveTo(side * 22, -6, side * 25, 0);
        c.quadraticCurveTo(side * 21, 5, side * 17, 4);
        c.quadraticCurveTo(side * 12, 9, side * 9, 4);
        c.quadraticCurveTo(side * 4, 6, 0, 0);
        c.fill();
        line(c, [[side * 2, 0], [side * 21, 0]], 'rgba(255, 255, 255, 0.4)', 1);
        c.restore();
      });
      [[-3.6, 0], [3.6, 0], [0, -5]].forEach(function(p) { dot(c, p[0], p[1], 4, '#d9263a'); dot(c, p[0] - 1.2, p[1] - 1.4, 1.1, 'rgba(255, 255, 255, 0.8)'); });
    });
  }

  function wreath(c, x, y, r) {
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * TAU;
      dot(c, x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76, r * 0.24, i % 2 ? '#237a4a' : '#2e9460');
    }
    for (let i = 0; i < 7; i++) dot(c, x + Math.cos(i / 7 * TAU + 0.3) * r * 0.78, y + Math.sin(i / 7 * TAU + 0.3) * r * 0.78, r * 0.09, '#d9263a');
    [-1, 1].forEach(function(side) { shape(c, [[x, y + r * 0.72], [x + side * r * 0.42, y + r * 0.5], [x + side * r * 0.42, y + r * 0.98]], '#d9263a'); });
    dot(c, x, y + r * 0.73, r * 0.11, '#ff6b74');
  }

  // A log cabin with somebody home. Returns its windows and its chimney.
  function cabin(c, x, y, s, night) {
    const u = s / 100;
    at(c, x, y, u, 0, function() {
      box(c, 22, -98, 15, 34, 2, '#8d5a4a');
      box(c, 20, -102, 19, 7, 3, '#ffffff');
      box(c, -46, -48, 92, 48, 2, '#a4683f');
      for (let i = 1; i < 6; i++) line(c, [[-45, -48 + i * 8], [45, -48 + i * 8]], 'rgba(80, 40, 18, 0.35)', 1.4);
      shape(c, [[-46, -48], [0, -88], [46, -48]], '#8a5432');
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(-60, -43);
      c.quadraticCurveTo(-30, -78, 0, -97);
      c.quadraticCurveTo(30, -78, 60, -43);
      c.quadraticCurveTo(54, -34, 47, -43);
      c.quadraticCurveTo(24, -64, 0, -79);
      c.quadraticCurveTo(-24, -64, -47, -43);
      c.quadraticCurveTo(-54, -34, -60, -43);
      c.fill();
      line(c, [[-46, -42], [0, -78], [46, -42]], 'rgba(120, 165, 205, 0.45)', 2);
      [-28, 26].forEach(function(wx) {
        box(c, wx - 11, -37, 22, 20, 2, '#5d3820');
        box(c, wx - 9, -35, 18, 16, 1, night ? '#ffd66b' : '#ffe08a');
        line(c, [[wx, -35], [wx, -19]], '#5d3820', 1.8);
        line(c, [[wx - 9, -27], [wx + 9, -27]], '#5d3820', 1.8);
        box(c, wx - 13, -18, 26, 4.5, 2, '#ffffff');
      });
      box(c, -10, -34, 18, 34, 2, '#b3262f');
      wreath(c, -1, -22, 6);
      dot(c, 0, -60, 8, '#5d3820');
      dot(c, 0, -60, 6, night ? '#ffd66b' : '#ffe08a');
      box(c, -62, -3, 124, 6, 3, '#ffffff');
    });
    return { windows: [-28, 26].map(function(wx) { return { x: x + wx * u, y: y - 27 * u, r: 13 * u, color: '#ffcf5c' }; }), chimney: { x: x + 29.5 * u, y: y - 104 * u, r: 5 * u } };
  }

  function lampPost(c, x, y, h) {
    at(c, x, y, h / 100, 0, function() {
      line(c, [[0, 0], [0, -76]], '#37474f', 4.5);
      box(c, -8, -4, 16, 6, 2, '#37474f');
      line(c, [[0, -30], [0, -60]], '#e02b3c', 4.6);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2.4;
      c.beginPath();
      for (let i = 0; i < 5; i++) { c.moveTo(-2.4, -32 - i * 6.4); c.lineTo(2.4, -36 - i * 6.4); }
      c.stroke();
      shape(c, [[-7, -78], [7, -78], [10, -94], [-10, -94]], '#ffe08a');
      line(c, [[-7, -78], [7, -78], [10, -94], [-10, -94], [-7, -78]], '#37474f', 2);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(-14, -93);
      c.quadraticCurveTo(-8, -106, 0, -107);
      c.quadraticCurveTo(8, -106, 14, -93);
      c.closePath();
      c.fill();
      at(c, 0, -66, 0.4, 0, function() { holly(c, 0, 0, 30); });
    });
    return [{ x: x, y: y - h * 0.86, r: h * 0.09, color: '#ffcf5c' }];
  }

  // A reindeer facing right, its feet on (0, 0), about 100 tall. `gallop` moves the legs.
  function reindeer(c, gallop, red) {
    const fur = '#9a6238';
    const dark = '#6f4224';
    const leg = function(x, phase, color) {
      const s = gallop == null ? 0 : Math.sin(gallop + phase);
      line(c, [[x, -42], [x + s * 11, -22], [x + s * 20 - (s < 0 ? 5 : 0), -2 - Math.max(0, s) * 9]], color, 6);
    };
    leg(-20, 0.5, dark);
    leg(18, 2.6, dark);
    dot(c, 0, -50, 31, fur, 16);
    dot(c, -4, -41, 22, '#c79469', 7);
    leg(-26, 0, fur);
    leg(23, 2.1, fur);
    dot(c, -32, -56, 6, '#fff4e4', 5);
    shape(c, [[12, -58], [30, -84], [42, -76], [30, -46]], fur);
    dot(c, 43, -84, 14, fur, 9.5);
    dot(c, 30, -92, 8, dark, 3.4);
    line(c, [[35, -92], [29, -110], [18, -118]], '#c9a27a', 3.4);
    line(c, [[30, -108], [36, -120]], '#c9a27a', 3);
    line(c, [[40, -92], [42, -111], [53, -119]], '#c9a27a', 3.4);
    line(c, [[42, -109], [37, -121]], '#c9a27a', 3);
    dot(c, 45, -87, 2.4, '#2b1a10');
    dot(c, 56, -83, red ? 5.4 : 3.6, red ? '#ff2d3f' : '#3d2616');
    if (red) dot(c, 54.4, -85, 1.6, 'rgba(255, 255, 255, 0.85)');
    line(c, [[17, -60], [33, -56]], '#d9263a', 5);
    dot(c, 25, -54, 3, '#ffd54f');
  }

  // Santa on his way over, right to left when `side` is -1. `t` is seconds.
  function sleigh(c, x, y, s, t, side) {
    at(c, x, y, s / 100, 0, function() {
      c.scale(side, 1);
      c.strokeStyle = '#8d2430';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(38, -46);
      c.quadraticCurveTo(170, -30, 392, -52 + Math.sin(t * 5) * 6);
      c.stroke();
      [392, 270, 148].forEach(function(dx, i) {
        c.save();
        c.translate(dx, Math.sin(t * 5 - i * 0.9) * 7);
        c.rotate(-0.05 + Math.sin(t * 5 - i * 0.9 + 1) * 0.05);
        reindeer(c, t * 11 - i, i === 0);
        c.restore();
      });
      c.save();
      c.translate(-10, Math.sin(t * 5 - 3) * 6);
      c.rotate(-0.04);
      // The sack, Santa, then the sleigh in front of them.
      dot(c, -38, -66, 27, '#a06a3c', 29);
      present(c, -50, -86, 26, '#2e8b57', '#ffd54f');
      present(c, -24, -88, 22, '#e8515c', '#ffffff');
      dot(c, 14, -58, 24, '#d62839', 26);
      line(c, [[18, -62], [42, -50]], '#d62839', 11);
      dot(c, 45, -49, 6, '#ffffff');
      dot(c, 17, -90, 15, '#ffd9bf');
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(4, -90);
      c.quadraticCurveTo(6, -62, 24, -64);
      c.quadraticCurveTo(34, -70, 32, -87);
      c.quadraticCurveTo(24, -80, 18, -84);
      c.quadraticCurveTo(10, -88, 4, -90);
      c.fill();
      dot(c, 24, -93, 2, '#33231a');
      dot(c, 32, -88, 3.4, '#ff9d8a');
      at(c, 15, -99, 34, -0.12, function() { santaHat(c); });
      c.fillStyle = '#c21f30';
      c.beginPath();
      c.moveTo(-76, -78);
      c.quadraticCurveTo(-88, -20, -46, -16);
      c.lineTo(34, -16);
      c.quadraticCurveTo(62, -20, 58, -52);
      c.quadraticCurveTo(48, -38, 34, -44);
      c.lineTo(-40, -44);
      c.quadraticCurveTo(-60, -48, -64, -78);
      c.closePath();
      c.fill();
      line(c, [[-70, -76], [-68, -52], [-44, -38], [34, -38], [52, -44]], '#ffd54f', 3.4);
      line(c, [[-40, -16], [-44, -4]], '#ffc107', 4);
      line(c, [[24, -16], [28, -4]], '#ffc107', 4);
      c.strokeStyle = '#ffc107';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-74, -4);
      c.lineTo(48, -4);
      c.quadraticCurveTo(76, -6, 70, -28);
      c.stroke();
      c.restore();
    });
  }

  // The brim is 1 wide with its middle on (0, 0); the hat stands on it.
  function santaHat(c) {
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-0.43, -0.06);
    c.bezierCurveTo(-0.42, -0.5, -0.14, -0.84, 0.16, -0.86);
    c.bezierCurveTo(0.44, -0.87, 0.64, -0.62, 0.66, -0.34);
    c.bezierCurveTo(0.52, -0.52, 0.4, -0.52, 0.34, -0.45);
    c.bezierCurveTo(0.4, -0.32, 0.43, -0.2, 0.43, -0.06);
    c.closePath();
    c.fillStyle = '#e02b3c';
    c.fill();
    c.strokeStyle = '#8e1626';
    c.lineWidth = 0.045;
    c.stroke();
    c.strokeStyle = 'rgba(130, 15, 35, 0.45)';
    c.lineWidth = 0.05;
    c.beginPath();
    c.moveTo(0.33, -0.44);
    c.quadraticCurveTo(0.2, -0.6, 0.04, -0.62);
    c.stroke();
    [[0.68, -0.28, 0.135], [-0.4, -0.02, 0.12], [-0.24, 0, 0.13], [-0.08, 0.01, 0.13], [0.09, 0.01, 0.13], [0.25, 0, 0.13], [0.4, -0.02, 0.12]].forEach(function(p) {
      dot(c, p[0], p[1], p[2] + 0.022, '#aab9c8');
    });
    [[0.68, -0.28, 0.135], [-0.4, -0.02, 0.12], [-0.24, 0, 0.13], [-0.08, 0.01, 0.13], [0.09, 0.01, 0.13], [0.25, 0, 0.13], [0.4, -0.02, 0.12]].forEach(function(p) {
      dot(c, p[0], p[1], p[2], '#ffffff');
    });
    c.restore();
  }

  function penguin(c, x, y, h, t) {
    at(c, x, y, h / 100, Math.sin(t * 2.4) * 0.06, function() {
      dot(c, -13, -3, 12, '#ff9f2e', 5);
      dot(c, 13, -3, 12, '#ff9f2e', 5);
      line(c, [[-25, -56], [-38, -36 - Math.sin(t * 5) * 7]], '#263a4e', 11);
      line(c, [[25, -56], [38, -36 - Math.sin(t * 5) * 7]], '#263a4e', 11);
      dot(c, 0, -44, 31, '#263a4e', 42);
      dot(c, 0, -36, 22, '#ffffff', 32);
      dot(c, -8, -66, 10, '#ffffff', 11);
      dot(c, 8, -66, 10, '#ffffff', 11);
      dot(c, -8, -67, 3.4, '#1b2733');
      dot(c, 8, -67, 3.4, '#1b2733');
      shape(c, [[-6, -59], [6, -59], [0, -50]], '#ff9f2e');
      c.fillStyle = '#e02b3c';
      box(c, -25, -51, 50, 8, 4, '#e02b3c');
      shape(c, [[10, -46], [20, -46], [21, -28], [12, -28]], '#e02b3c');
    });
  }

  // ---- Land ---------------------------------------------------------------------------

  // The height of rolling ground at x, around `y`.
  function hillAt(x, y, w, tall, seed) {
    return y - tall * (Math.sin(x / w * 5.2 + seed) * 0.55 + Math.sin(x / w * 11 + seed * 2.3) * 0.25);
  }

  function hill(c, w, h, y, tall, seed, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, hillAt(x, y, w, tall, seed));
    c.lineTo(w + 12, h);
    c.fill();
  }

  function mountains(c, w, y, tall, seed, color, cap) {
    const rand = dice(seed);
    const n = Math.max(4, Math.round(w / (tall * 1.5)));
    for (let i = 0; i <= n; i++) {
      const x = w * (i + rand() * 0.5 - 0.25) / n;
      const high = tall * (0.62 + rand() * 0.38);
      const half = high * (0.85 + rand() * 0.3);
      shape(c, [[x - half, y], [x, y - high], [x + half, y]], color);
      shape(c, [[x - half * 0.36, y - high * 0.64], [x, y - high], [x + half * 0.36, y - high * 0.64], [x + half * 0.17, y - high * 0.72], [x + half * 0.03, y - high * 0.6], [x - half * 0.14, y - high * 0.73]], cap);
    }
  }

  // ---- Sky ------------------------------------------------------------------------------

  function sky(c, w, h, colors) {
    const g = c.createLinearGradient(0, 0, 0, h);
    colors.forEach(function(color, i) { g.addColorStop(i / (colors.length - 1), color); });
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }

  function stars(c, w, h, seed) {
    const rand = dice(seed);
    const n = Math.round(w * h / 9000);
    for (let i = 0; i < n; i++) dot(c, rand() * w, rand() * h, 0.6 + rand() * 1.3, 'rgba(255, 255, 255, ' + (0.35 + rand() * 0.6).toFixed(2) + ')');
  }

  function moon(c, x, y, r) {
    const g = c.createRadialGradient(x, y, r * 0.8, x, y, r * 4);
    g.addColorStop(0, 'rgba(255, 248, 220, 0.35)');
    g.addColorStop(1, 'rgba(255, 248, 220, 0)');
    dot(c, x, y, r * 4, g);
    dot(c, x, y, r, '#fff8e1');
    [[-0.3, -0.2, 0.2], [0.3, 0.25, 0.26], [0.2, -0.4, 0.12]].forEach(function(p) { dot(c, x + p[0] * r, y + p[1] * r, p[2] * r, 'rgba(214, 200, 160, 0.5)'); });
  }

  // White along the top of whatever `draw` draws in a box `size` wide and tall
  // with its feet at the bottom middle: snow for anything at all.
  function frost(size, thick, draw) {
    const scale = 2;
    const n = Math.round(size * scale);
    const from = document.createElement('canvas');
    from.width = from.height = n;
    const f = from.getContext('2d', { willReadFrequently: true });
    f.scale(scale, scale);
    f.translate(size / 2, size);
    draw(f);
    const alpha = f.getImageData(0, 0, n, n).data;
    const tops = [];
    for (let x = 0; x < n; x++) {
      let y = 0;
      while (y < n && alpha[(y * n + x) * 4 + 3] < 200) y += 1;
      tops.push(y);
    }
    const to = document.createElement('canvas');
    to.width = to.height = n;
    const c = to.getContext('2d');
    tops.forEach(function(y, x) {
      if (y >= n) return;
      const slope = Math.abs((tops[Math.min(n - 1, x + 4)] || 0) - (tops[Math.max(0, x - 4)] || 0)) / 8;
      const deep = Math.max(1, thick * scale * Math.max(0.12, 1.1 - slope * 0.55) * (0.86 + 0.14 * Math.sin(x * 0.19)));
      c.fillStyle = '#b9d2e8';
      c.fillRect(x, y - deep * 0.3, 1, deep * 1.3 + 2);
      c.fillStyle = '#ffffff';
      c.fillRect(x, y - deep * 0.3, 1, deep * 1.3);
    });
    return to;
  }

  // A shiny ball.
  function ball(c, x, y, r, color) {
    dot(c, x, y, r, mix(color, '#081a4a', 0.28));
    dot(c, x - r * 0.05, y - r * 0.07, r * 0.91, color);
    dot(c, x - r * 0.36, y - r * 0.42, r * 0.2, 'rgba(255, 255, 255, 0.7)', r * 0.14);
  }

  // Any number, for what moves; the page's letters are there by the time it does.
  let letters = null;

  function count(c, n, x, y, size, color) {
    letters = letters || getComputedStyle(document.documentElement).getPropertyValue('--font-letters') || 'sans-serif';
    c.font = 'bold ' + size + 'px ' + letters;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(String(n), x, y);
  }

  // A fat 15, `h` tall, its middle at (x, y).
  function fifteen(c, x, y, h, color, line) {
    c.save();
    c.translate(x, y);
    c.scale(h / 100, h / 100);
    c.lineCap = c.lineJoin = 'round';
    [[line, 34], [color, 19]].forEach(function(pen) {
      if (!pen[0]) return;
      c.strokeStyle = pen[0];
      c.lineWidth = pen[1];
      c.beginPath();
      c.moveTo(-50, -26);
      c.lineTo(-30, -41);
      c.lineTo(-30, 41);
      c.moveTo(42, -41);
      c.lineTo(8, -41);
      c.lineTo(4, -7);
      c.bezierCurveTo(16, -17, 46, -14, 46, 14);
      c.bezierCurveTo(46, 45, 10, 50, -2, 30);
      c.stroke();
    });
    c.restore();
  }

  return {
    foilStar: foilStar, foilBalloon: foilBalloon, foilDigit: foilDigit,
    TAU: TAU, mix: mix, dice: dice, ball: ball, count: count, fifteen: fifteen, dot: dot, line: line, shape: shape, box: box, at: at, star: star, angel: angel, snowflake: snowflake, pine: pine, snowman: snowman,
    present: present, candyCane: candyCane, holly: holly, wreath: wreath, cabin: cabin, lampPost: lampPost, reindeer: reindeer, sleigh: sleigh, santaHat: santaHat,
    penguin: penguin, hillAt: hillAt, hill: hill, mountains: mountains, frost: frost, sky: sky, stars: stars, moon: moon
  };
})();
