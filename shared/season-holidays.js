// The holidays other than Christmas: what hangs, who stands about and who goes by.
// The parts of a look are listed at the top of shared/season-looks.js, and what is
// alive on the page in each one is in shared/season-life.js.
//
// They all stand in the same countryside, so each one here is mostly a set of
// colors and small drawings that `dress` turns into a look.
(function() {
  const A = SEASON_ART;
  const TAU = A.TAU;

  // ---- Small things -------------------------------------------------------------------

  function heart(c, x, y, r, color, turn) {
    A.at(c, x, y, r, turn || 0, function() {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, 0.95);
      c.bezierCurveTo(-1.5, -0.1, -0.85, -1.15, 0, -0.45);
      c.bezierCurveTo(0.85, -1.15, 1.5, -0.1, 0, 0.95);
      c.fill();
    });
  }

  function clover(c, x, y, r, color, leaves, turn) {
    A.at(c, x, y, r, turn || 0, function() {
      c.strokeStyle = A.mix(color, '#0b3d1c', 0.25);
      c.lineWidth = 0.14;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(0.05, 0.6, 0.34, 1);
      c.stroke();
      for (let i = 0; i < leaves; i++) {
        c.save();
        c.rotate(i * TAU / leaves + (leaves === 4 ? TAU / 8 : 0));
        heart(c, 0, -0.52, 0.5, color);
        A.line(c, [[0, -0.1], [0, -0.5]], 'rgba(255, 255, 255, 0.35)', 0.06);
        c.restore();
      }
    });
  }

  // Standing on (x, y), `h` tall.
  function egg(c, x, y, h, color, trim, kind, turn) {
    A.at(c, x, y, h / 100, turn || 0, function() {
      c.save();
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(52, 0, 44, -100, 0, -100);
      c.bezierCurveTo(-44, -100, -52, 0, 0, 0);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.clip();
      if (kind === 'dots') {
        [[-20, -74], [8, -82], [-2, -56], [26, -58], [-28, -44], [14, -32], [-10, -20], [32, -24], [-34, -14]].forEach(function(p) { A.dot(c, p[0], p[1], 6, trim); });
      } else {
        const rows = kind === 'wave' ? [-66, -34] : [-72, -50, -28];
        rows.forEach(function(row) {
          const points = [];
          for (let i = -5; i <= 5; i++) points.push([i * 9, row + (kind === 'wave' ? (i % 2 ? 7 : -7) : 0)]);
          A.line(c, points, trim, kind === 'wave' ? 8 : 7);
        });
        if (kind === 'wave') [-24, 0, 24].forEach(function(dx) { A.dot(c, dx, -50, 4, '#ffffff'); });
      }
      A.dot(c, 24, -40, 26, 'rgba(60, 30, 80, 0.08)', 60);
      A.dot(c, -15, -74, 6, 'rgba(255, 255, 255, 0.6)', 11);
      c.restore();
    });
  }

  // About as wide as it is tall. Lit, it has a face that glows.
  function pumpkin(c, x, y, h, face, lit) {
    const glow = [];
    A.at(c, x, y, h / 80, 0, function() {
      A.dot(c, 0, -1, 44, 'rgba(50, 25, 10, 0.18)', 5);
      A.line(c, [[0, -60], [3, -72], [11, -78]], '#5f7f35', 8);
      [[-27, 18, '#e2711d'], [27, 18, '#e2711d'], [-14, 20, '#f08a24'], [14, 20, '#f08a24'], [0, 17, '#ff9d3a']].forEach(function(p) { A.dot(c, p[0], -31, p[1], p[2], 31); });
      A.dot(c, -20, -48, 4, 'rgba(255, 255, 255, 0.35)', 8);
      if (!face) return;
      const fill = lit ? '#ffe680' : '#5b2407';
      A.shape(c, [[-22, -34], [-14, -48], [-6, -34]], fill);
      A.shape(c, [[22, -34], [14, -48], [6, -34]], fill);
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(-26, -26);
      c.quadraticCurveTo(0, 0, 26, -26);
      c.quadraticCurveTo(0, -12, -26, -26);
      c.fill();
      A.shape(c, [[-7, -17.6], [0, -18.6], [0, -12], [-6, -12]], lit ? '#f08a24' : '#ff9d3a');
    });
    if (face && lit) glow.push({ x: x, y: y - h * 0.4, r: h * 0.45, color: '#ffb52e' });
    return glow;
  }

  function maple(c, x, y, r, color, turn) {
    A.at(c, x, y, r, turn || 0, function() {
      const half = [[0, -1], [0.17, -0.56], [0.42, -0.7], [0.36, -0.28], [0.84, -0.4], [0.7, -0.08], [0.98, 0.12], [0.44, 0.3], [0.5, 0.52], [0.07, 0.42]];
      A.shape(c, half.concat(half.slice(1).reverse().map(function(p) { return [-p[0], p[1]]; })), color);
      A.line(c, [[0, -0.6], [0, 0.98]], A.mix(color, '#4a1f0a', 0.45), 0.09);
      A.line(c, [[-0.5, -0.12], [0, 0.3], [0.5, -0.12]], A.mix(color, '#4a1f0a', 0.35), 0.06);
    });
  }

  function leaf(c, x, y, r, color, turn) {
    A.at(c, x, y, r, turn || 0, function() {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, -1);
      c.quadraticCurveTo(0.85, -0.2, 0, 0.75);
      c.quadraticCurveTo(-0.85, -0.2, 0, -1);
      c.fill();
      A.line(c, [[0, -0.7], [0, 1]], A.mix(color, '#4a1f0a', 0.4), 0.09);
    });
  }

  function petal(c, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 0.8);
    c.bezierCurveTo(-0.9, 0.2, -0.6, -0.8, -0.12, -0.72);
    c.lineTo(0, -0.5);
    c.lineTo(0.12, -0.72);
    c.bezierCurveTo(0.6, -0.8, 0.9, 0.2, 0, 0.8);
    c.fill();
  }

  function flower(c, x, y, r, color, middle) {
    for (let i = 0; i < 5; i++) A.dot(c, x + Math.sin(i * TAU / 5) * r * 0.58, y - Math.cos(i * TAU / 5) * r * 0.58, r * 0.46, color);
    A.dot(c, x, y, r * 0.34, middle || '#ffd54f');
  }

  function tulip(c, x, y, h, color) {
    A.at(c, x, y, h / 50, 0, function() {
      A.line(c, [[0, 0], [0, -30]], '#4f9e4a', 3.4);
      c.fillStyle = '#5fb257';
      c.beginPath();
      c.moveTo(0, -2);
      c.quadraticCurveTo(-15, -12, -12, -26);
      c.quadraticCurveTo(-3, -16, 0, -2);
      c.quadraticCurveTo(15, -10, 13, -22);
      c.quadraticCurveTo(4, -14, 0, -2);
      c.fill();
      A.shape(c, [[-10, -46], [-5, -40], [0, -50], [5, -40], [10, -46], [9, -32], [0, -26], [-9, -32]], color);
    });
  }

  function sweet(c, color) {
    A.shape(c, [[-0.95, -0.42], [-0.4, 0], [-0.95, 0.42]], A.mix(color, '#ffffff', 0.35));
    A.shape(c, [[0.95, -0.42], [0.4, 0], [0.95, 0.42]], A.mix(color, '#ffffff', 0.35));
    A.dot(c, 0, 0, 0.55, color);
    c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    c.lineWidth = 0.13;
    c.beginPath();
    c.arc(0.1, 0.1, 0.3, 2.6, 5.4);
    c.stroke();
  }

  function candyCorn(c) {
    c.lineJoin = 'round';
    [['#ffd23f', 0, 1], ['#ff8a1f', 0.36, 1], ['#fffaf0', 0.7, 1]].forEach(function(band) {
      c.save();
      c.beginPath();
      c.rect(-1, 0.8 - 1.65, 2, 1.65 * (1 - band[1]));
      c.clip();
      c.beginPath();
      c.moveTo(0, -0.85);
      c.quadraticCurveTo(0.2, -0.85, 0.66, 0.5);
      c.quadraticCurveTo(0.7, 0.8, 0.4, 0.8);
      c.lineTo(-0.4, 0.8);
      c.quadraticCurveTo(-0.7, 0.8, -0.66, 0.5);
      c.quadraticCurveTo(-0.2, -0.85, 0, -0.85);
      c.fillStyle = band[0];
      c.fill();
      c.restore();
    });
  }

  function coin(c, r) {
    A.dot(c, 0, 0, r, '#d99a00');
    A.dot(c, 0, -r * 0.06, r * 0.9, '#ffcf33');
    A.star(c, 0, 0, r * 0.52, '#fff2b3');
  }

  function flag(c, x, y, w, t) {
    const h = w * 0.58;
    const strips = 14;
    for (let i = 0; i < strips; i++) {
      const at = i / strips;
      const wave = Math.sin(at * 6 - t * 3) * h * 0.05 * at;
      const wide = w / strips + 0.6;
      for (let s = 0; s < 7; s++) {
        c.fillStyle = s % 2 ? '#ffffff' : '#d32f3c';
        c.fillRect(x + at * w, y + wave + s * h / 7, wide, h / 7 + 0.5);
      }
      if (at < 0.42) {
        c.fillStyle = '#2b4c9b';
        c.fillRect(x + at * w, y + wave, wide, h * 4 / 7);
      }
    }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) A.star(c, x + w * (0.08 + i * 0.13), y + h * (0.1 + r * 0.18), w * 0.036, '#ffffff');
  }

  Object.assign(A, { heart: heart, clover: clover, pumpkin: pumpkin, leaf: leaf, petal: petal, flower: flower, tulip: tulip, coin: coin, bunny: bunny, ghost: ghost, turkey: turkey, leprechaun: leprechaun, paintedEgg: paintedEgg, bat: bat, spider: spider });

  // ---- Trees and houses --------------------------------------------------------------------

  // A round tree, its foot on (x, y). `hang(c)` puts things in it, in a crown that
  // reaches from (-40, -100) to (40, -34).
  function tree(c, x, y, h, green, hang, trunk) {
    A.at(c, x, y, h / 100, 0, function() {
      A.shape(c, [[-6, 0], [6, 0], [4, -46], [-4, -46]], trunk || '#7a5238');
      A.line(c, [[0, -34], [13, -50]], trunk || '#7a5238', 4);
      const crown = [[0, -78, 23], [-21, -63, 20], [21, -63, 20], [-10, -51, 17], [12, -50, 17]];
      crown.forEach(function(b) { A.dot(c, b[0], b[1] + 3, b[2], A.mix(green, '#22324a', 0.22)); });
      crown.forEach(function(b) { A.dot(c, b[0], b[1], b[2] * 0.95, green); });
      [[-8, -84, 11], [-26, -68, 8], [14, -72, 7]].forEach(function(b) { A.dot(c, b[0], b[1], b[2], A.mix(green, '#ffffff', 0.24)); });
      if (hang) hang(c);
    });
  }

  function heartTree(c, x, y, h, color, hang) {
    A.at(c, x, y, h / 100, 0, function() {
      A.shape(c, [[-5, 0], [5, 0], [3.4, -46], [-3.4, -46]], '#8a5a4a');
      heart(c, 0, -63, 43, A.mix(color, '#7a1f4a', 0.25));
      heart(c, 0, -65, 40, color);
      A.dot(c, -17, -80, 7, 'rgba(255, 255, 255, 0.4)', 5);
      if (hang) hang(c);
    });
  }

  function bareTree(c, x, y, h, color) {
    A.at(c, x, y, h / 100, 0, function() {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-10, 0);
      c.quadraticCurveTo(-3, -22, -6, -50);
      c.lineTo(6, -50);
      c.quadraticCurveTo(3, -22, 12, 0);
      c.fill();
      const grow = function(px, py, a, long, wide) {
        const bend = a + 0.24;
        const mx = px + Math.cos(a) * long * 0.5;
        const my = py + Math.sin(a) * long * 0.5;
        const ex = mx + Math.cos(bend) * long * 0.5;
        const ey = my + Math.sin(bend) * long * 0.5;
        A.line(c, [[px, py], [mx, my], [ex, ey]], color, wide);
        if (wide < 2) return;
        grow(ex, ey, a - 0.5, long * 0.66, wide * 0.6);
        grow(mx, my, a + 0.72, long * 0.6, wide * 0.55);
      };
      grow(0, -46, -2.35, 30, 7);
      grow(0, -46, -1.35, 32, 7);
      grow(2, -34, -0.42, 24, 5);
    });
  }

  // Returns its windows and chimney, as the Christmas cabin does.
  function cottage(c, x, y, s, night, o) {
    const u = s / 100;
    A.at(c, x, y, u, 0, function() {
      A.box(c, 20, -96, 14, 34, 2, A.mix(o.roof, '#3a2a2a', 0.35));
      A.box(c, -42, -50, 84, 50, 3, o.wall);
      A.shape(c, [[-42, -50], [0, -84], [42, -50]], o.wall);
      c.fillStyle = 'rgba(60, 30, 40, 0.1)';
      c.fillRect(-42, -8, 84, 8);
      A.line(c, [[-52, -45], [0, -88], [52, -45]], o.roof, 12);
      A.line(c, [[-52, -48], [0, -91], [52, -48]], A.mix(o.roof, '#ffffff', 0.3), 3);
      [-26, 26].forEach(function(wx) {
        A.box(c, wx - 11, -38, 22, 21, 3, o.trim);
        A.box(c, wx - 8.5, -35.5, 17, 16, 1.5, night ? '#ffd66b' : '#cdeaf7');
        A.line(c, [[wx, -35], [wx, -20]], o.trim, 2);
        A.line(c, [[wx - 8, -27.5], [wx + 8, -27.5]], o.trim, 2);
      });
      A.box(c, -9.5, -33, 19, 33, 8, o.door);
      A.dot(c, 5, -15, 1.8, '#ffd54f');
      o.mark(c);
    });
    return { windows: [-26, 26].map(function(wx) { return { x: x + wx * u, y: y - 27 * u, r: 12 * u, color: '#ffcf5c' }; }), chimney: { x: x + 27 * u, y: y - 98 * u, r: 5 * u } };
  }

  function lamp(c, x, y, h, pole, mark) {
    A.at(c, x, y, h / 100, 0, function() {
      A.line(c, [[0, 0], [0, -78]], pole, 4.5);
      A.box(c, -8, -4, 16, 6, 2, pole);
      A.shape(c, [[-7, -78], [7, -78], [10, -94], [-10, -94]], '#ffe08a');
      A.line(c, [[-7, -78], [7, -78], [10, -94], [-10, -94], [-7, -78]], pole, 2);
      A.shape(c, [[-13, -93], [0, -104], [13, -93]], pole);
      mark(c);
    });
    return [{ x: x, y: y - h * 0.86, r: h * 0.09, color: '#ffcf5c' }];
  }

  function cloud(c, x, y, r, color) {
    // In one go, or a see-through one would show where its parts overlap.
    c.fillStyle = color;
    c.beginPath();
    [[-1, 0.1, 0.62], [0, -0.2, 0.9], [1, 0.05, 0.7], [0.1, 0.3, 1]].forEach(function(p) {
      c.moveTo(x + p[0] * r + p[2] * r, y + p[1] * r);
      c.ellipse(x + p[0] * r, y + p[1] * r, p[2] * r, p[2] * r * 0.72, 0, 0, TAU);
    });
    c.fill();
  }

  function rainbow(c, x, y, r) {
    ['#ff6b6b', '#ff9f43', '#ffd93d', '#5fd068', '#4d9dff', '#9b6bff'].forEach(function(color, i) {
      c.strokeStyle = color;
      c.globalAlpha = 0.62;
      c.lineWidth = r * 0.052;
      c.lineCap = 'butt';
      c.beginPath();
      c.arc(x, y, r * (1 - i * 0.05), Math.PI, TAU);
      c.stroke();
    });
    c.globalAlpha = 1;
  }

  // ---- Who stands about -------------------------------------------------------------------------

  function eyes(c, y, apart, r) {
    [-1, 1].forEach(function(side) {
      A.dot(c, side * apart, y, r, '#33231a');
      A.dot(c, side * apart - r * 0.3, y - r * 0.4, r * 0.35, '#ffffff');
    });
  }

  function bear(c, x, y, h, fur, holds, hat) {
    const pale = A.mix(fur, '#ffffff', 0.55);
    A.at(c, x, y, h / 100, 0, function() {
      A.dot(c, 0, 0, 30, 'rgba(50, 30, 40, 0.16)', 5);
      [-1, 1].forEach(function(side) {
        A.dot(c, side * 16, -8, 11, fur, 9);
        A.dot(c, side * 17, -8, 5.6, pale, 5);
        A.dot(c, side * 20, -86, 9.5, fur);
        A.dot(c, side * 20, -86, 5, pale);
      });
      A.dot(c, 0, -30, 25, fur, 26);
      A.dot(c, 0, -28, 16, pale, 18);
      A.dot(c, 0, -69, 26, fur, 23);
      A.dot(c, 0, -61, 12, pale, 9.5);
      A.dot(c, 0, -65, 4, '#4a2c22', 3);
      A.line(c, [[-4, -58], [0, -55.6], [4, -58]], '#4a2c22', 1.8);
      eyes(c, -73, 10, 3.2);
      A.dot(c, -17, -64, 4, 'rgba(255, 120, 140, 0.45)', 3);
      A.dot(c, 17, -64, 4, 'rgba(255, 120, 140, 0.45)', 3);
      if (holds) holds(c);
      A.line(c, [[-22, -40], [-13, -26]], A.mix(fur, '#3a2010', 0.08), 10);
      A.line(c, [[22, -40], [13, -26]], A.mix(fur, '#3a2010', 0.08), 10);
      if (hat) A.at(c, 2, -86, 34, 0.08, function() { hat(c); });
    });
  }

  function bunny(c, x, y, h) {
    A.at(c, x, y, h / 100, 0, function() {
      A.dot(c, 0, 0, 28, 'rgba(50, 60, 40, 0.16)', 5);
      [[-8, -0.12], [9, 0.16]].forEach(function(p) {
        c.save();
        c.translate(p[0], -66);
        c.rotate(p[1]);
        A.dot(c, 0, -18, 6.6, '#ffffff', 19);
        A.dot(c, 0, -17, 3.4, '#ffc1d3', 14);
        c.restore();
      });
      A.dot(c, 25, -14, 8, '#ffffff');
      A.dot(c, 0, -22, 22, '#f6f1f7', 22);
      A.dot(c, 0, -20, 14, '#ffffff', 15);
      A.dot(c, 0, -55, 20, '#ffffff', 18);
      A.dot(c, 0, -51, 3, '#ff8fb0', 2.3);
      A.line(c, [[-5, -47], [-2.5, -45], [0, -47], [2.5, -45], [5, -47]], '#a8697f', 1.6);
      eyes(c, -58, 8, 3);
      A.dot(c, -13, -50, 4, 'rgba(255, 140, 170, 0.45)', 3);
      A.dot(c, 13, -50, 4, 'rgba(255, 140, 170, 0.45)', 3);
      [-1, 1].forEach(function(side) { A.dot(c, side * 12, -3, 10, '#ffffff', 5.4); });
      egg(c, 0, -10, 24, '#8fd3f4', '#ffe066', 'wave');
      A.dot(c, -11, -22, 5.6, '#ffffff');
      A.dot(c, 11, -22, 5.6, '#ffffff');
    });
  }

  function ghost(c, x, y, h) {
    A.at(c, x, y, h / 100, 0, function() {
      A.dot(c, 0, 0, 24, 'rgba(40, 20, 60, 0.2)', 5);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(-26, -8);
      c.bezierCurveTo(-30, -60, -24, -94, 0, -94);
      c.bezierCurveTo(24, -94, 30, -60, 26, -8);
      c.quadraticCurveTo(20, -20, 13, -9);
      c.quadraticCurveTo(6, -20, 0, -8);
      c.quadraticCurveTo(-6, -20, -13, -9);
      c.quadraticCurveTo(-20, -20, -26, -8);
      c.fill();
      A.dot(c, 14, -44, 11, 'rgba(120, 110, 190, 0.12)', 36);
      eyes(c, -66, 9, 4.4);
      A.dot(c, 0, -52, 5, '#4a3a63', 6);
      A.dot(c, 0, -49, 3, '#ff8fa3', 2.6);
      A.dot(c, -17, -56, 4.4, 'rgba(255, 130, 160, 0.5)', 3);
      A.dot(c, 17, -56, 4.4, 'rgba(255, 130, 160, 0.5)', 3);
      A.line(c, [[-26, -46], [-36, -54]], '#ffffff', 9);
      A.line(c, [[26, -46], [36, -56]], '#ffffff', 9);
      pumpkin(c, 35, -34, 24, true, false);
    });
  }

  function turkey(c, x, y, h) {
    A.at(c, x, y, h / 100, 0, function() {
      A.dot(c, 0, 0, 26, 'rgba(70, 40, 10, 0.2)', 5);
      ['#c0392b', '#e67e22', '#f4b400', '#e67e22', '#8e5a2b', '#e67e22', '#f4b400', '#e67e22', '#c0392b'].forEach(function(color, i) {
        c.save();
        c.translate(0, -34);
        c.rotate((i - 4) * 0.36);
        A.dot(c, 0, -36, 10, color, 25);
        A.dot(c, 0, -51, 5, A.mix(color, '#ffffff', 0.4), 6);
        c.restore();
      });
      A.line(c, [[-8, -8], [-9, -1], [-14, 0]], '#e08a1e', 3);
      A.line(c, [[8, -8], [9, -1], [14, 0]], '#e08a1e', 3);
      A.dot(c, 0, -28, 23, '#7a4a2a', 23);
      A.dot(c, 0, -24, 14, '#a9713f', 15);
      A.dot(c, -20, -28, 7, '#5f3820', 13);
      A.dot(c, 20, -28, 7, '#5f3820', 13);
      A.dot(c, 0, -57, 14, '#8a5531', 14);
      eyes(c, -60, 6, 3);
      A.shape(c, [[-5, -56], [5, -56], [0, -48]], '#ffb300');
      A.dot(c, 5, -48, 2.8, '#d63a3a', 5);
    });
  }

  function lamb(c, x, y, h, hat) {
    A.at(c, x, y, h / 100, 0, function() {
      A.dot(c, 0, 0, 30, 'rgba(20, 70, 30, 0.2)', 5);
      [-16, -6, 7, 17].forEach(function(dx) { A.line(c, [[dx, -20], [dx, -2]], '#4b3b3b', 5.4); });
      [[-20, -34, 15], [-7, -43, 16], [9, -43, 16], [21, -33, 14], [-10, -26, 16], [9, -26, 16]].forEach(function(b) { A.dot(c, b[0], b[1], b[2], '#fdfbf4'); });
      [[-14, -40, 6], [4, -47, 6], [14, -32, 6]].forEach(function(b) { A.dot(c, b[0], b[1], b[2], '#ece6d6'); });
      A.dot(c, 24, -57, 13, '#5a4747', 15);
      A.dot(c, 11, -60, 7, '#5a4747', 3.6);
      A.dot(c, 37, -60, 7, '#5a4747', 3.6);
      [[17, -71, 7], [25, -74, 8], [32, -70, 6]].forEach(function(b) { A.dot(c, b[0], b[1], b[2], '#fdfbf4'); });
      [20, 29].forEach(function(ex) { A.dot(c, ex, -58, 3, '#ffffff'); A.dot(c, ex + 0.5, -58, 1.7, '#201514'); });
      A.line(c, [[21, -48], [25, -46], [29, -48]], '#2b1c1c', 1.6);
      clover(c, 36, -44, 8, '#2fae57', 3, 0.5);
      if (hat) A.at(c, 25, -78, 24, 0.12, function() { hat(c); });
    });
  }

  // ---- Who goes by ---------------------------------------------------------------------------------

  // A hot-air balloon, its basket's foot at (x, y).
  function balloon(colors, mark, rider) {
    return function(c, x, y, s, t, side) {
      A.at(c, x, y + s * 0.5, s / 100, Math.sin(t * 0.8) * 0.05, function() {
        A.line(c, [[-10, -20], [-22, -50]], '#8a6a4a', 1.6);
        A.line(c, [[10, -20], [22, -50]], '#8a6a4a', 1.6);
        c.save();
        c.beginPath();
        c.moveTo(-14, -44);
        c.bezierCurveTo(-30, -62, -52, -80, -50, -112);
        c.bezierCurveTo(-48, -146, -24, -160, 0, -160);
        c.bezierCurveTo(24, -160, 48, -146, 50, -112);
        c.bezierCurveTo(52, -80, 30, -62, 14, -44);
        c.closePath();
        c.fillStyle = colors[0];
        c.fill();
        c.clip();
        [[0, 15], [-31, 10], [31, 10]].forEach(function(p, i) { A.dot(c, p[0], -106, p[1], colors[i ? 2 : 1], 62); });
        A.dot(c, -20, -134, 8, 'rgba(255, 255, 255, 0.4)', 14);
        A.dot(c, 38, -96, 16, 'rgba(60, 20, 60, 0.08)', 60);
        c.restore();
        mark(c);
        c.save();
        c.scale(side, 1);
        rider(c);
        c.restore();
        A.box(c, -13, -20, 26, 20, 4, '#b9814e');
        A.line(c, [[-12, -13], [12, -13]], '#8f5f36', 2);
        A.line(c, [[-12, -7], [12, -7]], '#8f5f36', 2);
        A.box(c, -15, -23, 30, 5, 2.4, '#d79f66');
      });
    };
  }

  // A bear in its basket.
  function bearAboard(c) {
    A.dot(c, -7, -38, 3.6, '#c98f58');
    A.dot(c, 7, -38, 3.6, '#c98f58');
    A.dot(c, 0, -31, 9.5, '#c98f58', 9);
    A.dot(c, 0, -28, 4.4, '#f1d9bd', 3.4);
    A.dot(c, 0, -29.4, 1.6, '#4a2c22', 1.2);
    eyes(c, -33, 4, 1.6);
  }

  function bird(c, x, y, s, t, color, side) {
    A.at(c, x, y, s / 100, 0, function() {
      c.scale(side, 1);
      A.shape(c, [[-34, -4], [-64, -16], [-60, 4]], A.mix(color, '#3a2050', 0.2));
      A.dot(c, 0, 0, 36, color, 24);
      A.dot(c, 10, 9, 22, A.mix(color, '#ffffff', 0.55), 13);
      A.dot(c, 32, -20, 19, color);
      A.shape(c, [[48, -24], [66, -17], [48, -12]], '#ffb300');
      A.dot(c, 38, -25, 4, '#33231a');
      A.dot(c, 36.8, -26.6, 1.4, '#ffffff');
      c.save();
      c.translate(-4, -8);
      c.rotate(-0.3);
      c.scale(1, Math.sin(t * 13) * 0.9);
      A.dot(c, -8, -26, 13, A.mix(color, '#3a2050', 0.14), 30);
      c.restore();
    });
  }

  function lovebirds(c, x, y, s, t, side) {
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.5 + i / 4) % 1;
      c.globalAlpha = 1 - u;
      heart(c, x - side * s * (1.1 + u * 1.3), y - s * (0.1 + u * 0.5) + Math.sin(u * 7 + i) * s * 0.1, s * 0.1 * (0.6 + u), '#ff6f9c');
    }
    c.globalAlpha = 1;
    const up = Math.sin(t * 3) * s * 0.06;
    A.line(c, [[x - s * 0.55, y + up], [x - s * 0.3, y + s * 0.42]], '#d6456f', s * 0.02);
    A.line(c, [[x + s * 0.55, y - up], [x + s * 0.3, y + s * 0.42]], '#d6456f', s * 0.02);
    bird(c, x - s * 0.55, y + up, s * 0.62, t, side > 0 ? '#ff9ab8' : '#8fc7f2', side);
    bird(c, x + s * 0.55, y - up, s * 0.62, t + 0.2, side > 0 ? '#8fc7f2' : '#ff9ab8', side);
    A.box(c, x - s * 0.36, y + s * 0.4, s * 0.72, s * 0.46, s * 0.04, '#fffaf5');
    A.line(c, [[x - s * 0.34, y + s * 0.43], [x, y + s * 0.65], [x + s * 0.34, y + s * 0.43]], '#e5b9c6', s * 0.025);
    heart(c, x, y + s * 0.64, s * 0.12, '#e8315f');
  }

  // Standing about 20 below (0, 0), and 90 tall up to the top of his hat.
  function leprechaun(c, t) {
    A.line(c, [[-8, 10], [-9, 20]], '#3d2a1c', 8);
    A.line(c, [[9, 10], [11, 20]], '#3d2a1c', 8);
    A.dot(c, 0, -8, 18, '#2e9e4f', 21);
    A.box(c, -18, -5, 36, 6, 1, '#3d2a1c');
    A.box(c, -5, -7, 10, 10, 2, '#ffcf33');
    A.line(c, [[15, -16], [32, -30 + Math.sin(t * 6) * 5]], '#2e9e4f', 9);
    A.dot(c, 34, -33 + Math.sin(t * 6) * 5, 5.6, '#ffd9bf');
    A.line(c, [[-15, -14], [-24, 0]], '#2e9e4f', 9);
    A.dot(c, 1, -40, 17, '#f08a3c', 17);
    A.dot(c, 2, -44, 14, '#ffd9bf', 13);
    eyes(c, -46, 6, 2.4);
    A.dot(c, 2, -40, 3, '#ff9d8a', 2.4);
    A.line(c, [[-3, -35], [2, -33], [7, -35]], '#a8553a', 1.8);
    A.at(c, 1, -53, 34, -0.06, function() { greenHat(c); });
  }

  // Off somewhere on a cloud, throwing gold about.
  function onCloud(c, x, y, s, t, side) {
    A.at(c, x, y, s / 100, 0, function() {
      c.scale(side, 1);
      ['#ff6b6b', '#ff9f43', '#ffd93d', '#5fd068', '#4d9dff', '#9b6bff'].forEach(function(color, i) {
        const points = [];
        for (let k = 0; k <= 12; k++) points.push([-30 - k * 17, 14 + i * 5.4 + Math.sin(k * 0.7 - t * 3) * 7]);
        A.line(c, points, color, 6);
      });
      cloud(c, 0, 28, 40, '#ffffff');
      leprechaun(c, t);
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.8 + i / 3) % 1;
        A.at(c, 40 + u * 26, -36 - Math.sin(u * Math.PI) * 34 + u * 70, 1 - u * 0.4, 0, function() { c.scale(Math.cos(t * 7 + i), 1); coin(c, 7); });
      }
    });
  }

  function witchCat(c, x, y, s, t, side) {
    A.at(c, x, y, s / 100, Math.sin(t * 1.7) * 0.06, function() {
      c.scale(side, 1);
      for (let i = 0; i < 7; i++) {
        const u = (t * 0.6 + i / 7) % 1;
        c.globalAlpha = 1 - u;
        A.star(c, -84 - u * 90, 16 + Math.sin(i * 2.6 + u * 5) * 20, 8 * (1 - u * 0.5), i % 2 ? '#ffd23f' : '#c18bff', 4);
      }
      c.globalAlpha = 1;
      A.line(c, [[-64, 20], [74, 8]], '#8a5a36', 6);
      A.shape(c, [[-58, 14], [-104, 2], [-112, 18], [-106, 38], [-58, 26]], '#e8a93c');
      A.line(c, [[-62, 13], [-62, 27]], '#a5522a', 5);
      A.line(c, [[-28, 2], [-48, -14], [-44, -34]], '#2f2745', 7);
      A.dot(c, -6, -2, 27, '#2f2745', 19);
      A.line(c, [[12, 6], [22, 14]], '#2f2745', 9);
      A.shape(c, [[8, -36], [12, -54], [23, -41]], '#2f2745');
      A.shape(c, [[30, -42], [42, -54], [43, -35]], '#2f2745');
      A.dot(c, 26, -26, 21, '#2f2745', 18);
      [19, 34].forEach(function(ex) { A.dot(c, ex, -28, 5, '#ffe066', 5.6); A.dot(c, ex + 1, -28, 2, '#1c1530', 4.4); });
      A.dot(c, 27, -20, 2.6, '#ff9fb5', 2);
      A.shape(c, [[-24, -14], [10, -16], [-30, 18 + Math.sin(t * 9) * 4], [-48, 6 + Math.sin(t * 9) * 6]], '#8e44c9');
      A.at(c, 25, -41, 34, 0.06, function() { witchHat(c); });
    });
  }

  function geese(c, x, y, s, t, side) {
    [[0, 0], [-1, -0.5], [-1, 0.5], [-2, -1], [-2, 1]].forEach(function(p, i) {
      A.at(c, x + side * p[0] * s * 0.95, y + p[1] * s * 0.62 + Math.sin(t * 2 + i) * s * 0.05, s / 130, 0, function() {
        c.scale(side, 1);
        const flap = Math.sin(t * 6 - i * 0.7);
        A.shape(c, [[-4, -4], [-34, -4 - flap * 44], [18, -6]], '#6b5744');
        A.dot(c, 0, 0, 34, '#8b735c', 14);
        A.dot(c, -4, 5, 24, '#d9c9b4', 8);
        A.shape(c, [[-30, -3], [-52, -9], [-46, 6]], '#4a3a2e');
        A.line(c, [[24, -3], [44, -16], [58, -17]], '#3b3029', 8);
        A.dot(c, 61, -18, 8, '#3b3029', 7);
        A.dot(c, 57, -13, 4.6, '#fff8ea', 3.4);
        A.shape(c, [[67, -21], [80, -16], [67, -14]], '#f0962a');
        A.dot(c, 63, -20, 1.6, '#ffffff');
        A.shape(c, [[-8, -4], [-26, 2 - flap * 40], [16, -4]], '#a28a70');
      });
    });
  }

  // ---- Hats: the brim 1 wide with its middle on (0, 0) ------------------------------------------------

  function outlined(c, color, line) {
    c.lineJoin = 'round';
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = line;
    c.lineWidth = 0.045;
    c.stroke();
  }

  function heartBand(c) {
    c.lineCap = 'round';
    c.strokeStyle = '#c2185b';
    c.lineWidth = 0.1;
    c.beginPath();
    c.moveTo(-0.46, 0.06);
    c.quadraticCurveTo(0, -0.24, 0.46, 0.06);
    c.stroke();
    [-1, 1].forEach(function(side) {
      c.lineWidth = 0.055;
      c.beginPath();
      c.moveTo(side * 0.2, -0.08);
      for (let i = 1; i <= 6; i++) c.lineTo(side * (0.2 + i * 0.025) + (i % 2 ? 0.05 : -0.05), -0.08 - i * 0.055);
      c.stroke();
      heart(c, side * 0.37, -0.6, 0.27, '#8e0f3c', side * 0.2);
      heart(c, side * 0.37, -0.61, 0.23, '#ff4777', side * 0.2);
      A.dot(c, side * 0.37 - 0.08, -0.7, 0.04, 'rgba(255, 255, 255, 0.8)');
    });
  }

  function greenHat(c) {
    c.beginPath();
    c.moveTo(-0.33, -0.05);
    c.lineTo(-0.29, -0.68);
    c.quadraticCurveTo(0, -0.76, 0.29, -0.68);
    c.lineTo(0.33, -0.05);
    c.closePath();
    outlined(c, '#2fa155', '#14572b');
    A.shape(c, [[-0.33, -0.05], [-0.32, -0.25], [0.32, -0.25], [0.33, -0.05]], '#23282b');
    A.box(c, -0.13, -0.29, 0.26, 0.25, 0.04, '#ffcf33');
    A.box(c, -0.065, -0.225, 0.13, 0.12, 0.02, '#23282b');
    c.beginPath();
    c.ellipse(0, 0, 0.55, 0.1, 0, 0, TAU);
    outlined(c, '#2fa155', '#14572b');
    clover(c, 0.34, -0.42, 0.19, '#7be08f', 4, 0.3);
  }

  function bunnyEars(c) {
    [-1, 1].forEach(function(side) {
      c.save();
      c.translate(side * 0.2, -0.08);
      c.rotate(side * 0.2);
      c.beginPath();
      c.ellipse(0, -0.42, 0.155, 0.45, 0, 0, TAU);
      outlined(c, '#ffffff', '#b59aa8');
      A.dot(c, 0, -0.38, 0.075, '#ffb3cb', 0.31);
      c.restore();
    });
    c.lineCap = 'round';
    c.strokeStyle = '#f48fb1';
    c.lineWidth = 0.11;
    c.beginPath();
    c.moveTo(-0.46, 0.07);
    c.quadraticCurveTo(0, -0.24, 0.46, 0.07);
    c.stroke();
    flower(c, -0.2, -0.08, 0.15, '#fff59d', '#ffb300');
  }

  function starHat(c) {
    c.save();
    c.beginPath();
    c.moveTo(-0.32, -0.05);
    c.lineTo(-0.36, -0.82);
    c.quadraticCurveTo(0, -0.9, 0.36, -0.82);
    c.lineTo(0.32, -0.05);
    c.closePath();
    outlined(c, '#ffffff', '#33415f');
    c.clip();
    [-0.3, -0.02, 0.26].forEach(function(x) { c.fillStyle = '#d8323f'; c.fillRect(x - 0.065, -1, 0.14, 1); });
    c.fillStyle = '#2b4c9b';
    c.fillRect(-0.5, -0.3, 1, 0.3);
    [-0.2, 0, 0.2].forEach(function(x) { A.star(c, x, -0.17, 0.085, '#ffffff'); });
    c.restore();
    c.beginPath();
    c.ellipse(0, 0, 0.55, 0.1, 0, 0, TAU);
    outlined(c, '#2b4c9b', '#1a2f66');
  }

  function witchHat(c) {
    c.beginPath();
    c.moveTo(-0.36, -0.04);
    c.quadraticCurveTo(-0.16, -0.4, -0.08, -0.72);
    c.quadraticCurveTo(0.06, -1, 0.36, -0.88);
    c.quadraticCurveTo(0.16, -0.8, 0.18, -0.62);
    c.quadraticCurveTo(0.24, -0.34, 0.36, -0.04);
    c.closePath();
    outlined(c, '#5b3a96', '#2a1750');
    A.shape(c, [[-0.36, -0.04], [-0.27, -0.23], [0.29, -0.23], [0.36, -0.04]], '#ff8a1f');
    A.box(c, -0.1, -0.25, 0.2, 0.2, 0.03, '#ffe066');
    A.box(c, -0.045, -0.195, 0.09, 0.09, 0.01, '#5b3a96');
    c.beginPath();
    c.ellipse(0, 0, 0.62, 0.11, 0, 0, TAU);
    outlined(c, '#5b3a96', '#2a1750');
  }

  function leafCrown(c) {
    c.lineCap = 'round';
    c.strokeStyle = '#8a5a2b';
    c.lineWidth = 0.09;
    c.beginPath();
    c.moveTo(-0.46, 0.06);
    c.quadraticCurveTo(0, -0.2, 0.46, 0.06);
    c.stroke();
    [[-0.42, -0.06, 0.2, '#d9542b', -0.7], [0.42, -0.06, 0.2, '#d9542b', 0.7], [-0.23, -0.2, 0.23, '#f0a030', -0.35], [0.23, -0.2, 0.23, '#e8b838', 0.35], [0, -0.28, 0.28, '#c43a2a', 0]].forEach(function(p) {
      maple(c, p[0], p[1], p[2] * 1.14, '#6e2a12', p[4]);
      maple(c, p[0], p[1], p[2], p[3], p[4]);
    });
    [-0.12, 0.12].forEach(function(x) { A.dot(c, x, -0.07, 0.06, '#a3202a'); });
  }

  // ---- Leaves that fall, and what they pile up into --------------------------------------------------------------

  // Pictures that turn over as they come down. `kinds` draw in a box 2 across.
  function flutter(o) {
    return {
      behind: o.many * 1.7,
      front: o.many,
      gusts: true,
      speed: o.speed || [24, 58],
      sway: o.sway || 26,
      kinds: o.kinds,
      make: function(p, rand) {
        p.r = o.size[0] + rand() * (o.size[1] - o.size[0]);
        p.turn = rand() * 6;
        p.spin = (rand() - 0.5) * 2.2;
        p.kind = Math.floor(rand() * o.kinds.length);
      },
      draw: function(c, flakes, sprite) {
        const box = sprite.height;
        flakes.forEach(function(p) {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.turn);
          c.scale(0.45 + 0.55 * Math.abs(Math.cos(p.wave * 0.8)), 1);
          c.drawImage(sprite, p.kind * box, 0, box, box, -p.r * 1.25, -p.r * 1.25, p.r * 2.5, p.r * 2.5);
          c.restore();
        });
      }
    };
  }

  // The same things, lying on something.
  function heap(size, deep) {
    return {
      deep: deep || 1.1,
      draw: function(c, tops, lows, step, night, seed, sprite) {
        const box = sprite.height;
        const kinds = sprite.width / box;
        const rand = A.dice(Math.floor(seed * 97) + 1);
        const wide = (tops.length - 1) * step;
        [0, 1].forEach(function(row) {
          for (let x = size * (0.5 + row * 0.25); x < wide - size * 0.4; x += size * 0.56) {
            const i = Math.min(tops.length - 1, Math.round(x / step));
            const thick = lows[i] - tops[i];
            const kind = Math.floor(rand() * kinds);
            const turn = rand() * TAU;
            const s = size * (0.85 + rand() * 0.35) * Math.min(1, thick / 8);
            if (thick < 3) continue;
            const y = row ? tops[i] + s * 0.42 : (tops[i] + lows[i]) / 2 + s * 0.12;
            c.save();
            c.translate(x, y);
            c.rotate(turn);
            c.drawImage(sprite, kind * box, 0, box, box, -s * 0.62, -s * 0.62, s * 1.24, s * 1.24);
            c.restore();
          }
        });
      }
    };
  }

  // ---- The countryside --------------------------------------------------------------------------------------

  // Places in the grass along the front, away from the middle.
  const YARD = [[0.05, 0.62], [0.12, 0.3], [0.2, 0.76], [0.27, 0.3], [0.33, 0.82], [0.68, 0.78], [0.73, 0.3], [0.8, 0.72], [0.88, 0.32], [0.96, 0.72]];

  function countryside(kit) {
    return function(c, w, full, spot) {
      const k = kit.moods[spot.mood];
      const dim = spot.mood !== 'day';
      const h = full * (spot.floor || 1);
      const s = Math.min(w, h);
      const land = spot.horizon * h;
      const down = h - land;
      const glows = [];
      A.sky(c, w, h, k.sky);
      if (dim) {
        A.stars(c, w, land, 5);
        A.moon(c, w * 0.88, h * 0.17, s * (kit.moon || 0.036));
      }
      [[0.2, 0.16, 0.05], [0.52, 0.26, 0.036], [0.74, 0.12, 0.044]].forEach(function(p) { cloud(c, w * p[0], land * (p[1] + 0.12), s * p[2], k.cloud); });
      if (kit.over && !spot.bare) kit.over(c, w, h, land, s);
      const layers = [land + down * 0.06, land + down * 0.24, land + down * 0.52, land + down * 0.8];
      const tall = down * 0.11;
      const rand = A.dice(9);
      const trees = function(n, layer, seed, size, from, to) {
        for (let i = 0; i < n; i++) {
          const x = w * (from + (to - from) * (i + 0.15 + rand() * 0.7) / n);
          kit.tree(c, x, A.hillAt(x, layers[layer], w, tall, seed) + size * 0.04, size * (0.8 + rand() * 0.45), i, layer ? 0.1 : 0.34, k.hills[0]);
        }
      };
      A.hill(c, w, h, layers[0], tall, 1.2, k.hills[0]);
      trees(Math.round(w / 85), 0, 1.2, s * 0.075, 0, 1);
      A.hill(c, w, h, layers[1], tall, 3.1, k.hills[1]);
      trees(3, 1, 3.1, s * 0.14, 0, 0.24);
      trees(3, 1, 3.1, s * 0.14, 0.78, 1);
      const home = { x: w * spot.cabin, s: s * (spot.bare ? 0.09 : 0.15) };
      home.y = A.hillAt(home.x, layers[1], w, tall, 3.1) + down * (spot.bare ? 0.03 : 0.12);
      A.hill(c, w, h, layers[2], tall, 5.4, k.hills[2]);
      const lit = cottage(c, home.x, spot.bare ? home.y : Math.max(home.y, A.hillAt(home.x, layers[2], w, tall, 5.4) + 4), home.s, dim, kit.house);
      if (dim) lit.windows.forEach(function(g) { glows.push(g); });
      A.hill(c, w, full, layers[3], tall * 0.8, 7.7, k.hills[3]);
      if (spot.bare) return { glows: glows, smoke: lit.chimney };
      const ground = function(x) { return A.hillAt(x, layers[3], w, tall * 0.8, 7.7) + down * 0.06; };
      const put = function(more) { if (more) more.forEach(function(g) { glows.push(g); }); };
      const treeAt = w * spot.tree;
      const treeTall = Math.min(s * 0.4, h * 0.36);
      put(kit.big(c, treeAt, ground(treeAt), treeTall, dim, ground));
      const buddyAt = w * spot.snowman;
      put(kit.buddy(c, buddyAt, ground(buddyAt) + down * 0.03, Math.min(s * 0.2, h * 0.21), dim));
      const postAt = w * spot.lamp;
      put(kit.post(c, postAt, ground(postAt), s * 0.2, dim));
      // Little things in the grass, small enough to stay out of the way.
      [0.12, 0.17, 0.23, 0.3, 0.7, 0.76].forEach(function(at, i) { kit.bits[i % kit.bits.length](c, w * at, ground(w * at) + down * (0.03 + (i % 2) * 0.05), s * 0.045); });
      return { glows: glows, smoke: lit.chimney };
    };
  }

  // A kit of colors and drawings, as everything the pages may ask for.
  function dress(kit) {
    const day = kit.moods.day;
    const water = function(night) { return kit.moods[night ? 'night' : 'day']; };
    return {
      confetti: kit.confetti,
      confettiPicture: kit.confettiPicture,
      lights: { colors: kit.bulbs, wire: kit.wire, bulb: kit.bulb, gap: 47 },
      panorama: kit.panorama,
      scene: countryside(kit),
      life: kit.life,
      fall: kit.falls && flutter(kit.falls),
      pile: kit.falls && heap(kit.heapSize, kit.heapDeep),
      visitor: Object.assign({ first: 7, every: 46, takes: 15 }, kit.visitor),
      hat: kit.hat,
      tables: kit.tables,
      trim: kit.trim,
      coil: [[kit.panorama.sky[1], 7], [kit.panorama.metal, 4.5], ['#fff4d9', 1.6]],
      heaven: kit.heaven,
      land: day.hills,
      path: kit.path,
      woods: function(c, w, y, size, night) {
        [0.03, 0.09, 0.15, 0.35, 0.41, 0.63, 0.69, 0.86, 0.93, 0.98].forEach(function(at, i) {
          kit.tree(c, w * at, y + (i % 3) * size * 0.08, size * (0.75 + (i * 0.37 % 1) * 0.5), i, night ? 0.5 : 0.24, night ? '#1d2547' : day.hills[0]);
        });
      },
      yardSpots: YARD,
      yard: function(c, w, h, t, top, hop) {
        const u = Math.min(w, h) * 0.075;
        YARD.forEach(function(p, i) { kit.bits[i % kit.bits.length](c, w * p[0], h * (top + (1 - top) * p[1]) + u * (0.4 - hop(i)), u, t); });
      },
      shore: function(c, w, y, u, night) {
        const k = water(night);
        c.fillStyle = k.hills[1];
        c.beginPath();
        c.ellipse(w * 0.13, y + 6, u * 1.6, u * 0.42, 0, 0, TAU);
        c.ellipse(w * 0.27, y + 6, u * 0.8, u * 0.24, 0, 0, TAU);
        c.ellipse(w * 0.93, y + 6, u * 1.1, u * 0.3, 0, 0, TAU);
        c.fill();
        [[0.045, 0.7], [0.09, 0.86], [0.24, 0.6], [0.28, 0.48], [0.88, 0.6], [0.965, 0.82]].forEach(function(p, i) { kit.tree(c, w * p[0], y - u * 0.12, u * p[1], i, night ? 0.4 : 0.06, k.hills[1]); });
        cottage(c, w * 0.16, y - u * 0.24, u * 0.66, night, kit.house);
      },
      afloat: function(c, w, y, u, t, night, waveAt) {
        [[0.37, 0.5, 0], [0.8, 0.6, 1], [0.6, 0.38, 2]].forEach(function(f, i) {
          const x = w * f[0] + Math.sin(t * 0.16 + i * 2) * u * 0.5;
          c.save();
          c.translate(x, y + waveAt(x) + u * 0.05);
          c.rotate(Math.sin(t * 0.9 + i) * 0.05);
          kit.float(c, u * f[1], i, t);
          c.restore();
        });
      },
      boat: function(c, s, t) {
        for (let i = 0; i < 9; i++) {
          const f = i / 8 * 2 - 1;
          kit.charm(c, f * s * 0.72, s * (0.075 - f * f * 0.12), s * 0.052, i, t);
        }
      },
      seabed: function(c, w, y, u) {
        kit.sea.forEach(function(p) { p[1](c, w * p[0], y + u * 0.14, u * p[2]); });
      },
      seabedInMotion: function(c, w, y, u, t) {
        (kit.seaInMotion || []).forEach(function(p) { p[1](c, w * p[0], y + u * 0.14, u * p[2], t); });
      },
      tint: kit.tint,
      emblem: kit.emblem,
      fireworks: kit.fireworks
    };
  }

  // Hanging from (0, 0), about 14 tall, glowing or not.
  function hung(draw) {
    return function(c, color, on, i) {
      A.line(c, [[0, 0], [0, 4]], '#8a7a6a', 1.6);
      draw(c, on ? A.mix(color, '#ffffff', 0.12) : A.mix(color, '#2a2040', 0.26), on, i);
    };
  }

  function house(wall, roof, door, trim, mark) {
    return { wall: wall, roof: roof, door: door, trim: trim, mark: mark };
  }

  const NIGHT_SKY = ['#0a1130', '#1a2452', '#37407c'];

  // ---- Valentine's Day ----------------------------------------------------------------------------------------

  const PINKS = ['#ff5c8a', '#ff8fb1', '#e8315f', '#ffb3c8'];

  function letter(c, x, y, u) {
    A.at(c, x, y, u / 40, -0.1, function() {
      A.box(c, -20, -26, 40, 26, 3, '#fffaf5');
      A.line(c, [[-19, -25], [0, -12], [19, -25]], '#eab9c8', 2);
      heart(c, 0, -12, 6.5, '#e8315f');
    });
  }

  function roses(c, x, y, u) {
    A.at(c, x, y, u / 40, 0, function() {
      [[-10, -26, '#ff5c8a'], [10, -28, '#ffffff'], [0, -36, '#e8315f']].forEach(function(p) {
        A.line(c, [[p[0] * 0.4, 0], [p[0], p[1]]], '#4f9e5a', 2.6);
        A.dot(c, p[0], p[1], 8, p[2]);
        A.dot(c, p[0], p[1], 4.6, A.mix(p[2], '#7a0f35', 0.22));
        A.dot(c, p[0] - 0.6, p[1] - 0.8, 2.4, p[2]);
      });
      leaf(c, -5, -11, 7, '#5fb267', -1);
      leaf(c, 6, -13, 7, '#5fb267', 1);
    });
  }

  function balloons(c, x, y, h) {
    A.at(c, x, y, h / 100, 0, function() {
      [[-13, -78, '#ff5c8a'], [14, -74, '#ff9fbd'], [1, -94, '#e8315f']].forEach(function(p) {
        A.line(c, [[0, 0], [p[0] * 0.5, p[1] * 0.4], [p[0], p[1] + 12]], '#c98ba0', 1.4);
        heart(c, p[0], p[1], 14, p[2]);
        A.dot(c, p[0] - 5, p[1] - 5, 2.6, 'rgba(255, 255, 255, 0.7)');
      });
    });
  }

  SEASON_LOOKS.valentines = dress({
    panorama: {
      sky: skyOf('valentines'),
      ground: ['#775087', '#6f497a', '#502451', '#2f153b'],
      metal: '#efb4ac',
      lights: [[0.06, 0.707, 0.044], [0.113, 0.541, 0.026], [0.154, 0.669, 0.025], [0.111, 0.966, 0.014]]
    },
    confetti: ['#e8315f', '#ff8fb1', '#ffffff', '#ffd1dc', '#c86bdc'],
    confettiPicture: function(c) { heart(c, 0, 0, 0.9, '#ff4777'); },
    bulbs: ['#ff4777', '#ffffff', '#ff9ab8', '#d81b60', '#ffc1d6'],
    wire: '#b85c7c',
    bulb: hung(function(c, color) { heart(c, 0, 10.5, 7.6, color === '#ffffff' ? '#ffe3ec' : color); A.dot(c, -2.4, 8, 1.4, 'rgba(255, 255, 255, 0.9)'); }),
    moods: {
      day: { sky: ['#ffd3e0', '#ffe4ec', '#fff5f8'], cloud: 'rgba(255, 255, 255, 0.9)', hills: ['#f7c3d3', '#f9d0dc', '#fbdde6', '#ffeaf0'] },
      dusk: { sky: ['#5a2168', '#a83c84', '#f07a9f', '#ffc3b8'], cloud: 'rgba(255, 220, 232, 0.4)', hills: ['#d984ab', '#e79dbd', '#f1b6cd', '#fad0de'] },
      night: { sky: ['#1b0f33', '#3b1a52', '#6d2f6c'], cloud: 'rgba(200, 150, 200, 0.22)', hills: ['#5c3566', '#6c3f73', '#7d4b80', '#8f598f'] }
    },
    heaven: ['#ff9fc0', '#ffe9f0'],
    tree: function(c, x, y, h, i, far, land) { heartTree(c, x, y, h * 1.1, A.mix(PINKS[i % 4], land, far)); },
    house: house('#fff3f0', '#d6456f', '#e8315f', '#ffffff', function(c) { heart(c, 0, -62, 8, '#e8315f'); }),
    big: function(c, x, y, h, dim, ground) {
      heartTree(c, x, y, h, dim ? '#d8437a' : '#ff6f98', function() {
        [[-22, -76, 6], [4, -84, 5], [23, -74, 6], [-12, -56, 5], [14, -55, 6], [0, -40, 5]].forEach(function(p, i) { heart(c, p[0], p[1], p[2], i % 2 ? '#ffffff' : '#ffd1dc'); });
      });
      [[-0.3, 0.13, '#ffffff', '#e8315f'], [0.26, 0.15, '#ff8fb1', '#ffffff'], [-0.12, 0.1, '#c86bdc', '#ffffff']].forEach(function(p) { A.present(c, x + p[0] * h, ground(x + p[0] * h) + h * 0.03, p[1] * h, p[2], p[3]); });
    },
    buddy: function(c, x, y, h) { bear(c, x, y, h, '#b97a50', function() { heart(c, 0, -28, 17, '#a3123f'); heart(c, 0, -29, 15, '#ff4777'); A.dot(c, -5, -35, 2.6, 'rgba(255, 255, 255, 0.7)'); }); },
    // A letter box with a letter sticking out.
    post: function(c, x, y, h) {
      A.at(c, x, y, h / 100, 0, function() {
        A.line(c, [[0, 0], [0, -44]], '#8a5a4a', 7);
        letter(c, -8, -62, 34);
        A.box(c, -24, -74, 48, 32, 14, '#d6335f');
        A.box(c, -24, -58, 48, 16, 3, '#d6335f');
        A.box(c, -15, -63, 30, 4, 2, '#8e0f3c');
        heart(c, 0, -51, 6, '#ffffff');
        A.line(c, [[24, -56], [31, -56], [31, -74]], '#ffd54f', 4);
      });
    },
    bits: [letter, roses, function(c, x, y, u) { heart(c, x, y - u * 0.3, u * 0.3, '#ff8fb1', 0.2); }],
    life: 'hearts',
    visitor: { size: 0.1, draw: lovebirds, wide: 2.4 },
    hat: heartBand,
    tables: { tangram: ['#ffc9d8', '#43203a', '#f7a8c0', '#5e2c4c'], dots: ['#f6cfe6', '#3d2040'], write: ['#e0557f', '#54182f'], paint: ['#f08cab', '#4a1c34'] },
    trim: ['#ffffff', '#e8315f'],
    path: '#fff1e2',
    float: function(c, r, i) {
      // Two swans, neck to neck.
      [-1, 1].forEach(function(side) {
        c.save();
        c.scale(side, 1);
        A.dot(c, r * 0.62, -r * 0.18, r * 0.5, '#ffffff', r * 0.27);
        A.shape(c, [[r * 0.8, -r * 0.3], [r * 1.24, -r * 0.62], [r * 1.02, -r * 0.12]], i % 2 ? '#ffe9f0' : '#f3f3fb');
        A.line(c, [[r * 0.32, -r * 0.24], [r * 0.4, -r * 0.62], [r * 0.2, -r * 0.86]], '#ffffff', r * 0.15);
        A.dot(c, r * 0.17, -r * 0.87, r * 0.13, '#ffffff', r * 0.11);
        A.shape(c, [[r * 0.08, -r * 0.92], [-r * 0.0, -r * 0.8], [r * 0.12, -r * 0.8]], '#ff9f43');
        A.dot(c, r * 0.17, -r * 0.9, r * 0.025, '#33231a');
        c.restore();
      });
    },
    charm: function(c, x, y, r, i) { heart(c, x, y, r, i % 2 ? '#ffffff' : '#ff4777'); },
    sea: [[0.245, function(c, x, y, u) { balloons(c, x, y, u); }, 1.1], [0.62, function(c, x, y, u) { heartTree(c, x, y, u, '#ff6f98'); }, 1], [0.665, function(c, x, y, u) { A.present(c, x, y, u, '#ffffff', '#e8315f'); }, 0.3], [0.58, function(c, x, y, u) { heart(c, x, y - u * 0.5, u * 0.5, '#d81b60', -0.2); }, 0.32]],
    tint: { stone: ['#ffffff', '#d984a4'], berry: '#ff5c8a', flowers: ['#ff5c8a', '#ffffff'], card: ['#ff7ea2', '#d6335f', '#97173f'], shelf: ['#e8315f', '#b3204b'] },
    emblem: function(c) { heart(c, 0, 0.04, 0.86, '#ffffff'); heart(c, 0, 0.02, 0.66, '#ff4777'); A.dot(c, -0.24, -0.24, 0.1, 'rgba(255, 255, 255, 0.85)'); }
  });

  // ---- St. Patrick's Day -----------------------------------------------------------------------------------------

  const GREENS = ['#3aa75a', '#4fbb6c', '#2f9550', '#69c77f'];

  function potOfGold(c, x, y, h) {
    A.at(c, x, y, h / 60, 0, function() {
      A.dot(c, 0, 0, 30, 'rgba(10, 50, 20, 0.22)', 5);
      [[-15, -43], [0, -46], [14, -43], [-8, -51], [8, -51], [0, -57]].forEach(function(p) { c.save(); c.translate(p[0], p[1]); coin(c, 8.5); c.restore(); });
      A.line(c, [[-17, -4], [-20, 0]], '#1d2226', 7);
      A.line(c, [[17, -4], [20, 0]], '#1d2226', 7);
      A.dot(c, 0, -21, 30, '#31393f', 21);
      A.box(c, -27, -44, 54, 9, 4, '#454f57');
      A.dot(c, -15, -24, 4, 'rgba(255, 255, 255, 0.25)', 9);
      clover(c, 2, -21, 9, '#4fbb6c', 3, 0);
    });
  }

  function clovers(c, x, y, u) {
    clover(c, x - u * 0.28, y - u * 0.36, u * 0.3, '#2f9550', 3, -0.2);
    clover(c, x + u * 0.26, y - u * 0.32, u * 0.26, '#4fbb6c', 3, 0.25);
    clover(c, x, y - u * 0.56, u * 0.32, '#3aa75a', 4, 0);
  }

  SEASON_LOOKS['st-patricks'] = dress({
    panorama: {
      sky: skyOf('st-patricks'),
      ground: ['#286941', '#22614c', '#104641', '#072d35'],
      metal: '#efbf67',
      lights: [[0.083, 0.465, 0.061], [0.077, 0.598, 0.013], [0.897, 0.759, 0.029]]
    },
    confetti: ['#2fa155', '#7be08f', '#ffcf33', '#ffffff', '#ff9f43'],
    confettiPicture: function(c) { clover(c, 0, -0.08, 0.84, '#35b562', 4); },
    bulbs: ['#35c463', '#ffcf33', '#7be08f', '#ff9f43', '#1f9a4a'],
    wire: '#2c6b3f',
    bulb: hung(function(c, color, on, i) {
      if (i % 5 === 1) { c.save(); c.translate(0, 11); coin(c, 7); c.restore(); } else clover(c, 0, 11, 8.4, color, 3);
    }),
    moods: {
      day: { sky: ['#a9dcf5', '#d3eef9', '#f0fbf1'], cloud: 'rgba(255, 255, 255, 0.95)', hills: ['#a9dfa4', '#8fd48c', '#79c978', '#66bd68'] },
      dusk: { sky: ['#123a52', '#1f6b66', '#69b378', '#f3dc8c'], cloud: 'rgba(230, 255, 235, 0.35)', hills: ['#5fae78', '#4fa069', '#41915b', '#36834f'] },
      night: { sky: ['#071a30', '#0f3346', '#215a58'], cloud: 'rgba(160, 210, 190, 0.2)', hills: ['#2a5f4e', '#245646', '#1f4d3e', '#1b4537'] }
    },
    heaven: ['#7cc9ee', '#eaf8ee'],
    over: function(c, w, h, land, s) { rainbow(c, w * 0.5, land + (h - land) * 0.3, Math.min(w * 0.44, land * 1.02)); },
    tree: function(c, x, y, h, i, far, land) { tree(c, x, y, h, A.mix(GREENS[i % 4], land, far)); },
    house: house('#fff8e6', '#b8863f', '#2f9550', '#ffffff', function(c) { clover(c, 0, -62, 8, '#2f9550', 3); }),
    big: function(c, x, y, h, dim) {
      tree(c, x, y, h, dim ? '#2b7d47' : '#3aa75a', function() {
        [[-22, -72], [0, -88], [22, -74], [-10, -56], [13, -57]].forEach(function(p) { c.save(); c.translate(p[0], p[1]); coin(c, 5); c.restore(); });
      });
      potOfGold(c, x - h * 0.3, y + h * 0.03, h * 0.28);
      return dim ? [{ x: x - h * 0.3, y: y - h * 0.18, r: h * 0.1, color: '#ffd54f' }] : null;
    },
    buddy: function(c, x, y, h) { lamb(c, x + h * 0.1, y, h, greenHat); },
    post: function(c, x, y, h) { return lamp(c, x, y, h, '#24523a', function() { clover(c, 0, -62, 10, '#4fbb6c', 3); }); },
    bits: [clovers, function(c, x, y, u) { flower(c, x, y - u * 0.3, u * 0.24, '#ffffff'); flower(c, x + u * 0.4, y - u * 0.16, u * 0.18, '#ffffff'); }, clovers, function(c, x, y, u) { potOfGold(c, x, y, u * 0.72); }],
    life: 'gold',
    visitor: { size: 0.1, draw: onCloud, wide: 3 },
    hat: greenHat,
    tables: { tangram: ['#bfe6bd', '#16352b', '#9bd49b', '#23503f'], dots: ['#cdeec6', '#17342e'], write: ['#2f9550', '#123c24'], paint: ['#57b36f', '#173a28'] },
    trim: ['#ffffff', '#2f9550'],
    path: '#f0e2b4',
    float: function(c, r, i) { potOfGold(c, 0, r * 0.3, r * (i ? 0.9 : 1.05)); },
    charm: function(c, x, y, r, i) { if (i % 2) { c.save(); c.translate(x, y); coin(c, r * 0.85); c.restore(); } else clover(c, x, y - r * 0.1, r, '#7be08f', 3); },
    sea: [[0.25, function(c, x, y, u) { potOfGold(c, x, y, u); }, 0.55], [0.62, function(c, x, y, u) { clovers(c, x, y, u); }, 0.8], [0.67, function(c, x, y, u) { clovers(c, x, y, u); }, 0.5]],
    tint: { stone: ['#ffffff', '#4a9a55'], berry: '#ffcf33', flowers: ['#ffffff', '#ffcf33'], card: ['#46b567', '#23823f', '#125225'], shelf: ['#2f9550', '#1f6f3a'] },
    emblem: function(c) { clover(c, 0, -0.06, 0.92, '#eafbe9', 4); clover(c, 0, -0.06, 0.74, '#7be08f', 4); }
  });

  // ---- Easter ------------------------------------------------------------------------------------------------------

  const EGGS = [['#ff9fc2', '#ffffff', 'wave'], ['#8fd3f4', '#ffe066', 'stripes'], ['#ffe27a', '#ff8fb1', 'dots'], ['#b9a2f2', '#ffffff', 'dots'], ['#9be3b0', '#ff9f80', 'wave']];
  const BLOOMS = ['#ffb7d0', '#ffd0e0', '#d8f0b8', '#ffc4d8'];

  function paintedEgg(c, x, y, h, i, turn) {
    const e = EGGS[i % EGGS.length];
    egg(c, x, y, h, e[0], e[1], e[2], turn);
  }

  function basket(c, x, y, h) {
    A.at(c, x, y, h / 80, 0, function() {
      A.dot(c, 0, 0, 32, 'rgba(50, 70, 30, 0.18)', 5);
      c.strokeStyle = '#b9814e';
      c.lineWidth = 6;
      c.beginPath();
      c.ellipse(0, -34, 26, 40, 0, Math.PI, TAU);
      c.stroke();
      [[-17, 0, -0.3], [17, 1, 0.3], [0, 2, 0], [-9, 3, -0.1], [10, 4, 0.15]].forEach(function(p) { paintedEgg(c, p[0], -26, 32, p[1], p[2]); });
      A.shape(c, [[-32, -34], [32, -34], [25, 0], [-25, 0]], '#c98f58');
      [-26, -17, -8].forEach(function(row, i) { A.line(c, [[-30 + i * 2, row], [30 - i * 2, row]], '#a06c3c', 2.4); });
      A.box(c, -34, -38, 68, 8, 4, '#dba86f');
      heart(c, 0, -17, 6, '#ff8fb1');
    });
  }

  function eggInGrass(i) {
    return function(c, x, y, u) {
      paintedEgg(c, x, y, u * 0.72, i, i % 2 ? 0.14 : -0.12);
      [-0.3, -0.16, 0, 0.15, 0.3].forEach(function(dx, k) { A.line(c, [[x + dx * u, y + u * 0.04], [x + (dx * 1.2) * u, y - u * (k % 2 ? 0.2 : 0.14)]], '#5fb257', u * 0.05); });
    };
  }

  SEASON_LOOKS.easter = dress({
    panorama: {
      sky: skyOf('easter'),
      ground: ['#516f35', '#507344', '#244f55', '#18385a'],
      metal: '#b4c9ec',
      lights: [[0.061, 0.48, 0.02, '#fff3be'], [0.043, 0.654, 0.008, '#fffacd'], [0.929, 0.356, 0.017, '#ffe3bc']]
    },
    confetti: ['#ff9fc2', '#8fd3f4', '#ffe27a', '#b9a2f2', '#9be3b0'],
    confettiPicture: function(c) { flower(c, 0, 0, 0.86, '#ff9fc2'); },
    bulbs: ['#ff8fb8', '#6cc5f2', '#ffd84d', '#a98cf0', '#7fdc9a'],
    wire: '#6fae5c',
    bulb: hung(function(c, color, on, i) { egg(c, 0, 20, 17, color, '#ffffff', ['wave', 'dots', 'stripes'][i % 3]); }),
    moods: {
      day: { sky: ['#a8dcf7', '#d8f0fb', '#fff7ec'], cloud: 'rgba(255, 255, 255, 0.95)', hills: ['#c3e8a4', '#b2e091', '#a1d880', '#92cf71'] },
      dusk: { sky: ['#4a3f8f', '#9a6fbd', '#f3a4b8', '#ffe0b0'], cloud: 'rgba(255, 235, 240, 0.45)', hills: ['#a8c98a', '#98be7c', '#88b26f', '#7aa663'] },
      night: { sky: NIGHT_SKY, cloud: 'rgba(170, 180, 230, 0.22)', hills: ['#3a5d55', '#34554b', '#2f4d43', '#2a453b'] }
    },
    heaven: ['#86cdf3', '#fff3ea'],
    tree: function(c, x, y, h, i, far, land) { tree(c, x, y, h, A.mix(BLOOMS[i % 4], land, far)); },
    house: house('#fff6da', '#7fb6dd', '#ff8fb1', '#ffffff', function(c) { flower(c, 0, -62, 9, '#ff9fc2'); }),
    big: function(c, x, y, h, dim, ground) {
      tree(c, x, y, h, dim ? '#d58fb0' : '#ffb3cd', function() {
        [[-30, -72], [-16, -92], [6, -84], [26, -80], [-4, -66], [30, -58]].forEach(function(p) { flower(c, p[0], p[1], 5, '#ffffff', '#ff9fc2'); });
        [[-24, -46, 0], [-4, -40, 1], [20, -42, 3], [34, -52, 2]].forEach(function(p) {
          A.line(c, [[p[0], p[1] - 6], [p[0], p[1]]], '#a8697f', 1);
          paintedEgg(c, p[0], p[1] + 14, 14, p[2]);
        });
      });
      [[-0.34, 0.15, 1], [-0.22, 0.12, 2], [0.24, 0.14, 0], [0.34, 0.11, 4]].forEach(function(p) { paintedEgg(c, x + p[0] * h, ground(x + p[0] * h) + h * 0.03, p[1] * h, p[2], p[0]); });
    },
    buddy: function(c, x, y, h) { bunny(c, x, y, h * 1.05); },
    post: function(c, x, y, h) { basket(c, x, y + h * 0.05, h * 0.62); },
    bits: [eggInGrass(0), function(c, x, y, u) { tulip(c, x - u * 0.2, y, u * 0.85, '#ff7a9c'); tulip(c, x + u * 0.2, y + u * 0.06, u * 0.72, '#ffd23f'); }, eggInGrass(1), eggInGrass(3), function(c, x, y, u) { tulip(c, x, y, u * 0.85, '#a98cf0'); tulip(c, x + u * 0.34, y + u * 0.05, u * 0.7, '#ff7a9c'); }, eggInGrass(4)],
    life: 'spring',
    visitor: {
      size: 0.115, wide: 1.4,
      draw: balloon(['#ffd6e4', '#8fd3f4', '#ffe27a'], function(c) { [-34, 0, 34].forEach(function(x) { flower(c, x, -104 - (x ? 0 : 8), 9, '#ffffff', '#ff9fc2'); }); },
        function(c) { A.dot(c, 0, -30, 9.5, '#ffffff', 9); A.at(c, 0, -36, 17, 0, function() { bunnyEars(c); }); eyes(c, -31, 4, 1.7); A.dot(c, 0, -27.5, 1.6, '#ff8fb0', 1.2); })
    },
    hat: bunnyEars,
    tables: { tangram: ['#cdeadb', '#1f3a3a', '#aedcc6', '#2d5450'], dots: ['#d9d3f7', '#2a2750'], write: ['#8fc9ea', '#1c3a52'], paint: ['#a9d98f', '#24402a'] },
    trim: ['#ffffff', '#ff8fb1'],
    path: '#f6e7c6',
    float: function(c, r, i, t) {
      // A duckling.
      A.dot(c, 0, -r * 0.2, r * 0.52, '#ffe066', r * 0.32);
      A.shape(c, [[-r * 0.4, -r * 0.3], [-r * 0.72, -r * 0.5], [-r * 0.46, -r * 0.1]], '#ffe066');
      A.dot(c, r * 0.32, -r * 0.62, r * 0.26, '#ffe066');
      A.shape(c, [[r * 0.52, -r * 0.66], [r * 0.78, -r * 0.57], [r * 0.52, -r * 0.5]], '#ff9f2e');
      A.dot(c, r * 0.38, -r * 0.67, r * 0.045, '#33231a');
      A.dot(c, -r * 0.08, -r * 0.22 + Math.sin(t * 4) * r * 0.02, r * 0.25, '#ffd23f', r * 0.14);
      if (i < 2) A.at(c, r * 0.3, -r * 0.82, r * 0.42, 0.1, function() { bunnyEars(c); });
    },
    charm: function(c, x, y, r, i) { paintedEgg(c, x, y + r, r * 2.1, i); },
    sea: [[0.25, function(c, x, y, u) { basket(c, x, y, u); }, 0.8], [0.6, function(c, x, y, u) { paintedEgg(c, x, y, u, 0, -0.15); }, 0.42], [0.635, function(c, x, y, u) { paintedEgg(c, x, y, u, 2, 0.12); }, 0.5], [0.67, function(c, x, y, u) { paintedEgg(c, x, y, u, 3, 0.2); }, 0.38]],
    tint: { stone: ['#ffffff', '#7fae5c'], berry: '#ff9fc2', flowers: ['#ff9fc2', '#b9a2f2'], card: ['#b9a2f2', '#8f74d8', '#5b429f'], shelf: ['#ff8fb1', '#d9688c'] },
    emblem: function(c) { egg(c, 0, 0.92, 1.84, '#fffdf7', '#ff8fb1', 'wave'); }
  });

  // ---- The Fourth of July ---------------------------------------------------------------------------------------------

  function pinwheel(c, x, y, u, t) {
    A.line(c, [[x, y], [x, y - u * 0.75]], '#ffffff', u * 0.07);
    A.at(c, x, y - u * 0.78, u * 0.34, (t || 0) * 1.6, function() {
      for (let i = 0; i < 6; i++) {
        c.rotate(TAU / 6);
        A.shape(c, [[0, 0], [0.18, -0.98], [0.72, -0.5]], ['#e0404d', '#ffffff', '#3f6fd1'][i % 3]);
      }
      A.dot(c, 0, 0, 0.17, '#ffd54f');
    });
  }

  function smallFlag(c, x, y, u, t) {
    A.line(c, [[x, y], [x, y - u * 0.95]], '#c9a26a', u * 0.06);
    flag(c, x, y - u * 0.95, u * 0.72, t || 0);
  }

  SEASON_LOOKS['fourth-of-july'] = dress({
    panorama: {
      sky: skyOf('fourth-of-july'),
      ground: ['#273f75', '#2a4170', '#192e59', '#0d2046'],
      metal: '#d8b489',
      lights: [[0.092, 0.36, 0.045], [0.03, 0.65, 0.022], [0.107, 0.644, 0.016], [0.774, 0.75, 0.01], [0.805, 0.714, 0.011]]
    },
    confetti: ['#e0404d', '#ffffff', '#3f6fd1', '#ffd54f', '#8fb8ff'],
    confettiPicture: function(c) { A.star(c, 0, 0.05, 0.98, '#ffd54f'); },
    bulbs: ['#ff4b55', '#ffffff', '#4d8dff'],
    wire: '#33415f',
    bulb: hung(function(c, color, on) { A.star(c, 0, 11.5, 9.6, A.mix(color, '#26314f', on ? 0.22 : 0.45)); A.star(c, 0, 11.5, 7.8, color); }),
    moods: {
      day: { sky: ['#9fd2f7', '#cfe8fb', '#fdf6ea'], cloud: 'rgba(255, 255, 255, 0.95)', hills: ['#b4dc93', '#a3d380', '#92c96f', '#82be60'] },
      dusk: { sky: ['#0f1b52', '#3a3a8c', '#a05592', '#ffb07a'], cloud: 'rgba(190, 180, 230, 0.35)', hills: ['#56805f', '#4b7453', '#416848', '#385c3e'] },
      night: { sky: NIGHT_SKY, cloud: 'rgba(170, 180, 230, 0.2)', hills: ['#2c4b4a', '#274341', '#223b38', '#1e3431'] }
    },
    heaven: ['#6fbdf2', '#fdf3e4'],
    fireworks: [['#ff4b55', '#4d8dff', '#ffd54f', '#ffffff', '#ff8adf'], ['#d8263a', '#1f55c9', '#f08c00', '#c2318f']],
    tree: function(c, x, y, h, i, far, land) { tree(c, x, y, h, A.mix(['#4f9e4a', '#5fb257', '#46914a', '#6cbb5c'][i % 4], land, far)); },
    house: house('#ffffff', '#c23a45', '#2b4c9b', '#dfe8f7', function(c) { A.star(c, 0, -62, 9, '#2b4c9b'); [-26, 26].forEach(function(x) { A.shape(c, [[x - 12, -14], [x + 12, -14], [x, -6]], '#c23a45'); }); }),
    big: function(c, x, y, h, dim) {
      const glows = [];
      tree(c, x, y, h, dim ? '#35703f' : '#4f9e4a', function() {
        [[-30, -60], [-15, -52], [2, -50], [18, -53], [32, -62], [-22, -82], [-4, -76], [14, -80]].forEach(function(p, i) { A.star(c, p[0], p[1], 5, ['#ff5a64', '#ffffff', '#5f9bff'][i % 3]); });
      });
      if (dim) [[-0.22, 0.82], [0.02, 0.5], [0.3, 0.62]].forEach(function(p) { glows.push({ x: x + p[0] * h, y: y - p[1] * h, r: h * 0.04, color: '#ffe082', blink: true }); });
      // A picnic under it.
      A.shape(c, [[x - h * 0.5, y + h * 0.05], [x - h * 0.42, y - h * 0.03], [x - h * 0.12, y - h * 0.03], [x - h * 0.08, y + h * 0.05]], '#ffffff');
      for (let i = 0; i < 4; i++) A.shape(c, [[x - h * (0.49 - i * 0.105), y + h * 0.05], [x - h * (0.415 - i * 0.075), y - h * 0.03], [x - h * (0.38 - i * 0.075), y - h * 0.03], [x - h * (0.44 - i * 0.105), y + h * 0.05]], '#e0404d');
      A.at(c, x - h * 0.28, y - h * 0.002, h * 0.09, 0, function() {
        c.beginPath();
        c.arc(0, -0.5, 1, 0, Math.PI);
        c.fillStyle = '#2f9550';
        c.fill();
        c.beginPath();
        c.arc(0, -0.5, 0.82, 0, Math.PI);
        c.fillStyle = '#ff5a64';
        c.fill();
        [[-0.4, -0.25], [0, -0.1], [0.4, -0.25]].forEach(function(p) { A.dot(c, p[0], p[1], 0.07, '#3a1a20', 0.11); });
      });
      return glows;
    },
    buddy: function(c, x, y, h) { bear(c, x, y, h, '#c98f58', function() { smallFlag(c, 24, -16, 44, 0.4); }, starHat); },
    post: function(c, x, y, h) {
      A.line(c, [[x, y], [x, y - h * 1.35]], '#dfe6ee', h * 0.04);
      A.dot(c, x, y - h * 1.37, h * 0.035, '#ffd54f');
      flag(c, x + h * 0.02, y - h * 1.32, h * 0.72, 0.6);
    },
    bits: [pinwheel, smallFlag, function(c, x, y, u) { flower(c, x, y - u * 0.24, u * 0.22, '#e0404d'); flower(c, x + u * 0.42, y - u * 0.12, u * 0.18, '#5f8fe8'); }],
    life: 'rockets',
    visitor: { size: 0.115, wide: 1.4, draw: balloon(['#ffffff', '#e0404d', '#3f6fd1'], function(c) { A.star(c, 0, -108, 15, '#ffd54f'); }, bearAboard) },
    hat: starHat,
    tables: { tangram: ['#c4d8f2', '#1b2a4e', '#a5c2ea', '#293e6c'], dots: ['#d3dcf4', '#1e2850'], write: ['#c9404c', '#4a1a26'], paint: ['#5b82cc', '#1b2c55'] },
    trim: ['#ffffff', '#d8323f'],
    path: '#f1e3c2',
    float: function(c, r, i, t) {
      // A little sailboat.
      A.shape(c, [[-r * 0.8, -r * 0.2], [r * 0.8, -r * 0.2], [r * 0.52, r * 0.18], [-r * 0.52, r * 0.18]], i % 2 ? '#e0404d' : '#2b4c9b');
      A.line(c, [[0, -r * 0.2], [0, -r * 1.5]], '#8a6a4a', r * 0.07);
      A.shape(c, [[r * 0.07, -r * 1.4], [r * 0.72, -r * 0.34], [r * 0.07, -r * 0.34]], '#ffffff');
      A.shape(c, [[-r * 0.07, -r * 1.25], [-r * 0.55, -r * 0.34], [-r * 0.07, -r * 0.34]], i % 2 ? '#dfe8fb' : '#ffd9dc');
      A.star(c, r * 0.27, -r * 0.62, r * 0.17, '#e0404d');
      flag(c, 0, -r * 1.62, r * 0.34, t);
    },
    charm: function(c, x, y, r, i) { A.star(c, x, y, r * 1.1, ['#ff5a64', '#ffffff', '#5f9bff'][i % 3]); },
    seaInMotion: [[0.25, smallFlag, 0.95]],
    sea: [[0.62, function(c, x, y, u) { A.star(c, x, y - u * 0.45, u * 0.5, '#ffd54f'); }, 0.55], [0.665, function(c, x, y, u) { A.star(c, x, y - u * 0.4, u * 0.5, '#ff5a64'); }, 0.4], [0.58, function(c, x, y, u) { A.star(c, x, y - u * 0.4, u * 0.5, '#5f9bff'); }, 0.36]],
    tint: { stone: ['#ffffff', '#7fa050'], berry: '#e0404d', flowers: ['#e0404d', '#5f8fe8'], card: ['#4169bd', '#2b4c9b', '#182c61'], shelf: ['#d8323f', '#2b4c9b'] },
    emblem: function(c) { A.star(c, 0, 0.06, 1.02, '#ffffff'); A.star(c, 0, 0.06, 0.74, '#e0404d'); }
  });

  // ---- Halloween --------------------------------------------------------------------------------------------------------

  const SPOOKS = ['#6d5486', '#7a5f8e', '#5f4a78', '#86699a'];

  function bat(c, x, y, r, color, flap) {
    A.at(c, x, y, r, 0, function() {
      c.fillStyle = color;
      [-1, 1].forEach(function(side) {
        c.beginPath();
        c.moveTo(0, -0.1);
        c.quadraticCurveTo(side * 0.45, -0.62 * flap - 0.1, side * 1.1, -0.34 * flap);
        c.quadraticCurveTo(side * 0.86, -0.04, side * 0.82, 0.18);
        c.quadraticCurveTo(side * 0.6, 0, side * 0.44, 0.24);
        c.quadraticCurveTo(side * 0.24, 0.06, 0, 0.3);
        c.fill();
      });
      A.dot(c, 0, 0, 0.22, color, 0.28);
      A.shape(c, [[-0.2, -0.16], [-0.16, -0.46], [-0.02, -0.24]], color);
      A.shape(c, [[0.2, -0.16], [0.16, -0.46], [0.02, -0.24]], color);
      A.dot(c, -0.08, -0.08, 0.05, '#ffe066');
      A.dot(c, 0.08, -0.08, 0.05, '#ffe066');
    });
  }

  function spider(c, x, y, r, t) {
    A.at(c, x, y, r, 0, function() {
      [-1, 1].forEach(function(side) {
        [0, 1, 2, 3].forEach(function(i) {
          const wag = Math.sin(t * 5 + i * 1.7) * 0.1;
          A.line(c, [[side * 0.4, 0.5 + i * 0.12], [side * (1.15 + (i % 2) * 0.12), -0.1 + i * 0.36 + wag], [side * 1.35, 0.45 + i * 0.42 + wag]], '#3b2c58', 0.13);
        });
      });
      A.dot(c, 0, 0.75, 0.92, '#54407a', 0.86);
      A.dot(c, -0.28, 0.98, 0.2, '#7a62a8', 0.26);
      [-0.28, 0.28].forEach(function(dx) { A.dot(c, dx, 0.5, 0.27, '#ffffff'); A.dot(c, dx, 0.56, 0.13, '#1c1530'); });
      A.line(c, [[-0.2, 1.02], [0, 1.12], [0.2, 1.02]], '#ffffff', 0.08);
    });
  }

  function smallPumpkin(face) {
    return function(c, x, y, u) { pumpkin(c, x, y, u * 0.72, face, true); };
  }

  SEASON_LOOKS.halloween = dress({
    panorama: {
      sky: skyOf('halloween'),
      ground: ['#65412f', '#58354a', '#41234c', '#211432'],
      metal: '#d2845f',
      lights: [[0.045, 0.63, 0.041], [0.104, 0.41, 0.041], [0.892, 0.14, 0.067, '#ffecb8'], [0.886, 0.8, 0.054, '#ff982f'], [0.161, 0.605, 0.035]]
    },
    confetti: ['#ff8a1f', '#8e44c9', '#ffd23f', '#6fce5a', '#ffffff'],
    confettiPicture: function(c) { pumpkin(c, 0, 0.86, 1.64, true, false); },
    bulbs: ['#ff8a1f', '#a45be0', '#7bdc5a', '#ff8a1f', '#ffd23f'],
    wire: '#4a3a63',
    bulb: function(c, color, on, i) {
      A.line(c, [[0, 0], [0, 5]], '#4a3a63', 1.6);
      if (i % 2) {
        A.line(c, [[0, 3], [0, 6]], '#5f7f35', 3);
        [-3.6, 3.6, 0].forEach(function(x) { A.dot(c, x, 11, 4.6, on ? '#ff9a33' : '#c96a1c', 6); });
        A.shape(c, [[-4, 10.4], [-2.4, 7.6], [-1, 10.4]], on ? '#fff0a0' : '#5b2407');
        A.shape(c, [[4, 10.4], [2.4, 7.6], [1, 10.4]], on ? '#fff0a0' : '#5b2407');
        A.shape(c, [[-4, 12.2], [4, 12.2], [0, 15]], on ? '#fff0a0' : '#5b2407');
      } else {
        A.dot(c, 0, 10.5, 5.4, on ? A.mix(color, '#ffffff', 0.16) : A.mix(color, '#2a2040', 0.35), 6.4);
        A.dot(c, -1.6, 8.4, 1.3, 'rgba(255, 255, 255, 0.85)', 2);
      }
    },
    moods: {
      day: { sky: ['#e6cdf2', '#ffdcc0', '#ffeccb'], cloud: 'rgba(255, 255, 255, 0.75)', hills: ['#c9a9cf', '#c7b48c', '#b9a874', '#a99a63'] },
      dusk: { sky: ['#1f1140', '#54246f', '#b5486a', '#ff9a4a'], cloud: 'rgba(120, 80, 150, 0.45)', hills: ['#5e4272', '#523a64', '#473356', '#3d2c4a'] },
      night: { sky: ['#0b0720', '#21103f', '#4b2360'], cloud: 'rgba(130, 100, 170, 0.28)', hills: ['#3a2a54', '#33254a', '#2d2141', '#271d39'] }
    },
    moon: 0.07,
    heaven: ['#b98fd8', '#ffd9a8'],
    over: function(c, w, h, land, s) {
      [[0.3, 0.3, 0.034], [0.4, 0.2, 0.026], [0.64, 0.36, 0.03], [0.72, 0.24, 0.022], [0.16, 0.42, 0.024]].forEach(function(p, i) { bat(c, w * p[0], land * p[1], s * p[2], '#4a3563', i % 2 ? 0.6 : 1); });
    },
    tree: function(c, x, y, h, i, far, land) {
      if (i % 3 === 1) bareTree(c, x, y, h * 1.05, A.mix('#4a3a55', land, far));
      else tree(c, x, y, h, A.mix(i % 3 ? '#d9772f' : SPOOKS[i % 4], land, far));
    },
    house: house('#8f7bb0', '#4a3563', '#ff8a1f', '#3d2c4a', function(c) { A.dot(c, 0, -62, 8, '#3d2c4a'); A.dot(c, 0, -62, 6, '#ffe066'); bat(c, 0, -62, 6, '#4a3563', 1); }),
    big: function(c, x, y, h, dim, ground) {
      const glows = [];
      bareTree(c, x, y, h * 1.05, dim ? '#2a1d38' : '#5a4562');
      [[-0.24, 0.58], [0.2, 0.5], [-0.05, 0.82]].forEach(function(p) {
        A.line(c, [[x + p[0] * h, y - p[1] * h - h * 0.08], [x + p[0] * h, y - p[1] * h]], '#4a3a63', 1.4);
        pumpkin(c, x + p[0] * h, y - p[1] * h + h * 0.08, h * 0.09, true, true).forEach(function(g) { glows.push(g); });
      });
      [[-0.32, 0.2], [0.24, 0.17], [-0.12, 0.14]].forEach(function(p) { pumpkin(c, x + p[0] * h, ground(x + p[0] * h) + h * 0.03, p[1] * h, true, true).forEach(function(g) { glows.push(g); }); });
      return glows;
    },
    buddy: function(c, x, y, h) { ghost(c, x, y, h * 1.05); },
    post: function(c, x, y, h) { return lamp(c, x, y, h, '#3a2c50', function() { bat(c, 0, -112, 13, '#3a2c50', 1); }); },
    bits: [smallPumpkin(true), function(c, x, y, u) { A.at(c, x, y - u * 0.3, u * 0.32, 0.3, function() { sweet(c, '#8e44c9'); }); A.at(c, x + u * 0.42, y - u * 0.14, u * 0.24, -0.2, function() { candyCorn(c); }); }, smallPumpkin(false), function(c, x, y, u) { ghost(c, x, y, u * 0.95); }],
    life: 'haunting',
    visitor: { size: 0.1, draw: witchCat, wide: 2.4 },
    hat: witchHat,
    tables: { tangram: ['#d9c6e6', '#2a1f42', '#c2a8d6', '#3d2d5c'], dots: ['#f6d6b0', '#33203c'], write: ['#ee8a35', '#4f2712'], paint: ['#8f6fb3', '#2c1f45'] },
    trim: ['#2f2745', '#ff8a1f'],
    path: '#ecd9b4',
    float: function(c, r) { pumpkin(c, 0, r * 0.4, r * 1.15, true, true); },
    charm: function(c, x, y, r, i) { if (i % 2) A.dot(c, x, y, r * 0.75, '#b06be8'); else pumpkin(c, x, y + r, r * 2, false, false); },
    sea: [[0.25, function(c, x, y, u) { pumpkin(c, x, y, u, true, true); }, 0.6], [0.28, function(c, x, y, u) { pumpkin(c, x, y, u, true, true); }, 0.36], [0.62, function(c, x, y, u) { ghost(c, x, y, u); }, 0.85], [0.67, function(c, x, y, u) { pumpkin(c, x, y, u, true, true); }, 0.42]],
    tint: { stone: ['#fff3e0', '#8a6a3c'], berry: '#ff8a1f', flowers: ['#ff8a1f', '#a45be0'], card: ['#7a4fb0', '#54307f', '#2f1850'], shelf: ['#ff8a1f', '#54307f'] },
    emblem: function(c) { pumpkin(c, 0, 0.8, 1.66, true, true); }
  });

  // ---- Thanksgiving ------------------------------------------------------------------------------------------------------

  const LEAVES = ['#d9542b', '#f0a030', '#c43a2a', '#e8b838', '#a65a2a'];

  function hay(c, x, y, h) {
    A.at(c, x, y, h / 60, 0, function() {
      A.box(c, -40, -40, 80, 40, 7, '#e3b64e');
      [-31, -22, -12, -4].forEach(function(row, i) { A.line(c, [[-34 + i * 3, row], [-6 + i * 5, row + 2]], '#c79332', 2); A.line(c, [[6 - i * 2, row - 3], [34 - i, row]], '#f2cf78', 2); });
      [-18, 18].forEach(function(dx) { A.line(c, [[dx, -40], [dx, 0]], '#a5522a', 3.4); });
    });
  }

  function cornStook(c, x, y, h) {
    A.at(c, x, y, h / 100, 0, function() {
      A.dot(c, 0, 0, 24, 'rgba(70, 40, 10, 0.2)', 4);
      [-16, -10, -4, 3, 9, 16].forEach(function(dx, i) {
        A.line(c, [[dx * 1.3, 0], [dx * 0.35, -48], [dx * 1.2, -92 + (i % 2) * 8]], i % 2 ? '#d8b25a' : '#c39a44', 5);
        leaf(c, dx * 1.25, -84 + (i % 2) * 8, 13, i % 2 ? '#e3c274' : '#cfa650', dx * 0.05);
      });
      A.box(c, -10, -53, 20, 8, 4, '#c43a2a');
      [[-9, -24, 0.3], [9, -26, -0.3]].forEach(function(p) { c.save(); c.translate(p[0], p[1]); c.rotate(p[2]); A.dot(c, 0, 0, 5, '#ffd23f', 12); leaf(c, -4, 6, 9, '#8fae4a', -0.3); leaf(c, 4, 6, 9, '#8fae4a', 0.3); c.restore(); });
    });
  }

  function leafPile(c, x, y, u) {
    [[-0.3, 0.06], [0.28, 0.04], [0, 0.1], [-0.14, 0.24], [0.15, 0.24], [0, 0.4]].forEach(function(p, i) { maple(c, x + p[0] * u, y - p[1] * u, u * 0.26, LEAVES[i % 5], i * 1.3); });
  }

  SEASON_LOOKS.thanksgiving = dress({
    panorama: {
      sky: skyOf('thanksgiving'),
      ground: ['#9f5e32', '#935032', '#613444', '#372133'],
      metal: '#d7a454',
      lights: [[0.554, 0.762, 0.046, '#ffee91'], [0.19, 0.82, 0.018], [0.129, 0.669, 0.016]]
    },
    confetti: ['#d9542b', '#f0a030', '#c43a2a', '#ffd23f', '#8fae4a'],
    confettiPicture: function(c) { maple(c, 0, 0, 0.95, '#e0662b'); },
    bulbs: LEAVES,
    wire: '#8a5a2b',
    bulb: hung(function(c, color, on, i) {
      if (i % 4 === 2) { A.dot(c, 0, 11, 4.6, on ? '#c98f58' : '#a0693a', 6); A.box(c, -5.4, 4.4, 10.8, 5, 2.4, '#7a4a2a'); } else maple(c, 0, 12, 8.6, color, i % 2 ? 0.2 : -0.2);
    }),
    moods: {
      day: { sky: ['#bfe0ef', '#fbe8c8', '#fff3dc'], cloud: 'rgba(255, 255, 255, 0.9)', hills: ['#e2c27c', '#dbb566', '#d3a855', '#cb9c48'] },
      dusk: { sky: ['#4a2350', '#a0443f', '#ea8a3e', '#ffd98a'], cloud: 'rgba(255, 215, 180, 0.4)', hills: ['#b27a44', '#a46c3a', '#965f32', '#88542b'] },
      night: { sky: ['#120d2c', '#2b1a40', '#5a3148'], cloud: 'rgba(190, 150, 160, 0.22)', hills: ['#5b4238', '#513a31', '#47332b', '#3e2c25'] }
    },
    heaven: ['#f3b66a', '#fff0cf'],
    tree: function(c, x, y, h, i, far, land) { tree(c, x, y, h, A.mix(LEAVES[i % 5], land, far)); },
    house: house('#f6e2bf', '#9a4a2e', '#c43a2a', '#7a4a2a', function(c) { A.dot(c, 0, -62, 8.6, '#7a4a2a'); [0, 1, 2, 3, 4, 5].forEach(function(i) { maple(c, Math.cos(i * TAU / 6) * 7, -62 + Math.sin(i * TAU / 6) * 7, 4, LEAVES[i % 5], i); }); }),
    big: function(c, x, y, h, dim, ground) {
      tree(c, x, y, h, dim ? '#b5482a' : '#dd6a2c', function() {
        [[-28, -70], [-12, -90], [10, -78], [28, -68], [-6, -58], [18, -90], [-20, -52], [22, -50]].forEach(function(p, i) { maple(c, p[0], p[1], 7, LEAVES[(i + 1) % 5], i * 1.1); });
      });
      const at = function(f) { return ground(x + f * h) + h * 0.03; };
      hay(c, x - h * 0.3, at(-0.3), h * 0.22);
      pumpkin(c, x - h * 0.32, at(-0.3) - h * 0.14, h * 0.15);
      pumpkin(c, x - h * 0.1, at(-0.1) + h * 0.02, h * 0.18);
      pumpkin(c, x + h * 0.24, at(0.24), h * 0.14);
    },
    buddy: function(c, x, y, h) { turkey(c, x + h * 0.1, y, h * 1.05); },
    post: function(c, x, y, h) { cornStook(c, x, y, h * 0.95); },
    bits: [leafPile, smallPumpkin(false), leafPile, function(c, x, y, u) { A.at(c, x, y - u * 0.26, u * 0.26, 0, function() { A.dot(c, 0, 0.2, 0.7, '#c43a2a', 0.66); A.line(c, [[0, -0.4], [0.12, -0.8]], '#6b4326', 0.14); leaf(c, 0.36, -0.66, 0.36, '#7fae4a', 1.1); }); }, function(c, x, y, u) { hay(c, x, y, u * 0.62); }],
    life: 'harvest',
    falls: { many: 11, size: [7, 12.5], sway: 40, speed: [24, 56], kinds: [function(c) { maple(c, 0, 0, 0.95, '#d9542b'); }, function(c) { maple(c, 0, 0, 0.95, '#f0a030'); }, function(c) { leaf(c, 0, 0, 0.95, '#c43a2a'); }, function(c) { maple(c, 0, 0, 0.95, '#b5452a'); }, function(c) { leaf(c, 0, 0, 0.95, '#e0ae2e'); }] },
    heapSize: 15,
    heapDeep: 1.2,
    visitor: { size: 0.09, draw: geese, wide: 2.8 },
    hat: leafCrown,
    tables: { tangram: ['#f1d9ae', '#3a2820', '#e4c288', '#52392c'], dots: ['#f4dcc0', '#38261f'], write: ['#c25a30', '#45200f'], paint: ['#cf8a45', '#432a18'] },
    trim: ['#fff3dc', '#c43a2a'],
    path: '#f3dfb8',
    float: function(c, r, i) { c.scale(1, 0.55); maple(c, 0, 0, r * 0.75, LEAVES[i], 0.8 + i); },
    charm: function(c, x, y, r, i) { maple(c, x, y, r * 1.1, ['#ffb347', '#e0502b', '#ffd23f'][i % 3], i); },
    sea: [[0.25, function(c, x, y, u) { pumpkin(c, x, y, u); }, 0.58], [0.285, function(c, x, y, u) { pumpkin(c, x, y, u); }, 0.34], [0.62, function(c, x, y, u) { cornStook(c, x, y, u); }, 0.95], [0.67, function(c, x, y, u) { leafPile(c, x, y, u); }, 0.6]],
    tint: { stone: ['#fffaf0', '#a5793a'], berry: '#f0a030', flowers: ['#d9542b', '#ffd23f'], card: ['#dd7a35', '#b5482a', '#6e2612'], shelf: ['#c43a2a', '#7a3a1e'] },
    emblem: function(c) { maple(c, 0, 0, 1, '#fff1d6', 0); maple(c, 0, 0, 0.8, '#d9542b', 0); }
  });

  // ---- New Year ------------------------------------------------------------------------------------------------------------

  const NEW_YEAR_COLORS = ['#ffd772', '#ff8fb4', '#7fe3e0', '#b79bff', '#8fe39a', '#ff9d73'];

  function coneHat(c) {
    c.save();
    c.beginPath();
    c.moveTo(-0.44, 0.02);
    c.lineTo(0, -1.05);
    c.lineTo(0.44, 0.02);
    c.quadraticCurveTo(0, 0.16, -0.44, 0.02);
    c.closePath();
    outlined(c, '#ffcf4d', '#b0632a');
    c.clip();
    [['#ff7ea8', -0.02], ['#5fd3d6', -0.36], ['#a88bf5', -0.7]].forEach(function(band) {
      A.shape(c, [[-0.6, band[1]], [0.6, band[1] - 0.2], [0.6, band[1] - 0.05], [-0.6, band[1] + 0.15]], band[0]);
    });
    c.restore();
    A.dot(c, 0, -1.05, 0.18, '#ff7ea8');
    A.dot(c, 0.03, -1.02, 0.12, '#ffb6ce');
  }

  const NIGHT_TREES = ['#5f86b8', '#6f97c4', '#5579ad', '#7ba3c9'];

  function newYear() {
    const now = new Date();
    return now.getFullYear() + (now.getMonth() > 5 ? 1 : 0);
  }

  function partyHorn(c, x, y, u) {
    A.at(c, x, y - u * 0.2, u * 0.5, -0.45, function() {
      A.shape(c, [[-1, -0.1], [0.7, -0.42], [0.7, 0.42], [-1, 0.1]], '#ff7ea8');
      A.shape(c, [[-0.45, -0.2], [-0.1, -0.27], [-0.1, 0.27], [-0.45, 0.2]], '#ffe08a');
      A.shape(c, [[0.25, -0.34], [0.5, -0.38], [0.5, 0.38], [0.25, 0.34]], '#ffe08a');
      A.dot(c, 0.7, 0, 0.14, '#c94f7c', 0.42);
    });
  }

  function starInGrass(c, x, y, u) {
    A.at(c, x, y, u * 0.42, 0.15, function() { A.foilStar(c); });
  }

  function tassel(c, color, on, i) {
    const pale = A.mix(color, '#ffffff', 0.35);
    for (let k = -3; k <= 3; k++) A.line(c, [[k * 0.5, 4], [k * 1.9, 15], [k * 2.3, 21 - Math.abs(k) * 0.7]], k % 2 ? color : pale, 2);
    A.dot(c, 0, 3, 3.4, A.mix(color, '#4a2b7a', 0.18), 3);
    if (i % 4 === 0) A.at(c, 0, 9, 7, 0, function() { A.foilStar(c); });
  }

  function townClock(c, x, y, h, dim) {
    A.line(c, [[x, y], [x, y - h * 1.05]], '#3c4a86', h * 0.07);
    A.box(c, x - h * 0.13, y - h * 0.08, h * 0.26, h * 0.09, h * 0.03, '#3c4a86');
    A.dot(c, x, y - h * 1.28, h * 0.3, '#f0b53a');
    A.dot(c, x, y - h * 1.28, h * 0.245, dim ? '#fff1bf' : '#fffaf0');
    for (let k = 0; k < 12; k++) A.dot(c, x + Math.sin(k * TAU / 12) * h * 0.2, y - h * 1.28 - Math.cos(k * TAU / 12) * h * 0.2, h * (k % 3 ? 0.012 : 0.022), '#3c4a86');
    A.line(c, [[x, y - h * 1.28], [x, y - h * 1.45]], '#26315f', h * 0.03);
    A.line(c, [[x, y - h * 1.28], [x, y - h * 1.4]], '#26315f', h * 0.05);
    A.dot(c, x, y - h * 1.28, h * 0.03, '#e0557f');
    return dim ? [{ x: x, y: y - h * 1.28, r: h * 0.3, color: '#ffe9a8' }] : [];
  }

  function partyBalloons(c, x, y, h, colors) {
    colors.forEach(function(color, i) {
      const top = [x + (i - (colors.length - 1) / 2) * h * 0.3, y - h * (i % 2 ? 1 : 0.78)];
      A.line(c, [[x, y], top], '#fff3d6', h * 0.018);
      A.dot(c, top[0], top[1] - h * 0.16, h * 0.15, color, h * 0.19);
      A.dot(c, top[0] - h * 0.05, top[1] - h * 0.23, h * 0.035, 'rgba(255, 255, 255, 0.6)', h * 0.055);
    });
  }

  function littleBalloons(first) {
    return function(c, x, y, u) { partyBalloons(c, x, y, u * 0.9, [NEW_YEAR_COLORS[first], NEW_YEAR_COLORS[first + 2]]); };
  }

  function hatInGrass(c, x, y, u) {
    A.at(c, x, y, u * 0.62, 0.12, function() { coneHat(c); });
  }

  SEASON_LOOKS['new-year'] = Object.assign(dress({
    panorama: {
      sky: skyOf('new-year'),
      ground: ['#7f93cf', '#5a6fb2', '#26376f', '#101c47'],
      lights: [[0.944, 0.598, 0.045], [0.983, 0.65, 0.04], [0.956, 0.686, 0.04], [0.036, 0.66, 0.035], [0.125, 0.64, 0.028], [0.194, 0.775, 0.026], [0.089, 0.497, 0.026]],
      metal: '#ffe2a0',
      widest: 0.27,
      restless: [[0.0296, 0.3780, 0.7], [0.0428, 0.3771, 0.7], [0.0089, 0.4498], [0.0195, 0.4498], [0.0077, 0.4843], [0.0195, 0.4871], [0.0839, 0.4572, 0.7], [0.0770, 0.4959], [0.0770, 0.5433], [0.0895, 0.5433], [0.0577, 0.5032], [0.1357, 0.5511, 0.7], [0.1493, 0.5511, 0.7], [0.0444, 0.5511, 0.7], [0.0368, 0.5971], [0.0540, 0.5999], [0.1179, 0.6008, 0.7], [0.1114, 0.6390], [0.0798, 0.6768, 0.7]],
      calm: [[0.0368, 0.7205], [0.0114, 0.6031], [0.1255, 0.6938], [0.1114, 0.7505], [0.1515, 0.7284], [0.1639, 0.7749], [0.1880, 0.6842, 0.7], [0.1832, 0.7238], [0.0543, 0.7215]]
    },
    confetti: NEW_YEAR_COLORS.slice(0, 4).concat('#ffffff'),
    confettiPicture: function(c) { A.star(c, 0, 0.05, 0.98, '#ffd772'); },
    bulbs: ['#ffc94d', '#ff8fb4', '#7fe3e0', '#ffc94d', '#b79bff'],
    wire: '#c98f2e',
    bulb: tassel,
    moods: {
      day: { sky: ['#a9c8f2', '#ffe3d3', '#ffd9a0'], cloud: 'rgba(255, 255, 255, 0.9)', hills: ['#dfe6f8', '#d3def5', '#c6d4f1', '#b9caec'] },
      dusk: { sky: ['#101c5a', '#3c4398', '#a468ad', '#ffbd8a'], cloud: 'rgba(200, 180, 240, 0.35)', hills: ['#7f8dc8', '#6f7fbd', '#6071b0', '#5263a2'] },
      night: { sky: ['#071038', '#12246a', '#35489a'], cloud: 'rgba(170, 190, 240, 0.2)', hills: ['#40549a', '#384b8f', '#304283', '#283a78'] }
    },
    heaven: ['#a9c8f2', '#ffe9d2'],
    tree: function(c, x, y, h, i, far, land) { tree(c, x, y, h, A.mix(NIGHT_TREES[i % 4], land, far)); },
    house: house('#fff1d6', '#3f58a8', '#ff8fb4', '#ffd772', function(c) { A.star(c, 0, -62, 9, '#ffd772'); }),
    big: function(c, x, y, h, dim) {
      const digits = String(newYear()).split('').map(Number);
      const size = h * 0.44;
      const spots = digits.map(function(digit, i) { return [x + (i % 2 ? 0.06 : -0.06) * h, y - h * (1.72 - i * 0.4)]; });
      spots.forEach(function(p) { A.line(c, [[x, y], [p[0], p[1] + size * 0.45]], '#fff3d6', h * 0.012); });
      spots.forEach(function(p, i) { A.foilDigit(c, digits[i], p[0], p[1], size, '#ffcf4f', (i % 2 ? 1 : -1) * 0.07); });
      A.box(c, x - h * 0.07, y - h * 0.09, h * 0.14, h * 0.11, h * 0.02, '#ff7ea8');
      A.box(c, x - h * 0.015, y - h * 0.09, h * 0.03, h * 0.11, 0.1, '#fff3d6');
      return dim ? [{ x: x, y: y - h, r: h * 0.3, color: '#ffd772' }] : [];
    },
    buddy: function(c, x, y, h) { bear(c, x, y, h, '#c98f58', function() { partyBalloons(c, 24, -16, 44, [NEW_YEAR_COLORS[1], NEW_YEAR_COLORS[2]]); }, coneHat); },
    post: function(c, x, y, h, dim) { return townClock(c, x, y, h * 0.85, dim); },
    bits: [starInGrass, hatInGrass, littleBalloons(0), partyHorn],
    life: 'blooms',
    hat: coneHat,
    tables: { tangram: ['#cfdcf6', '#16255c', '#a9bfec', '#2c4188'], dots: ['#d9e4f8', '#16235a'], write: ['#3f58a8', '#15215a'], paint: ['#5f7cc4', '#1a2a66'] },
    trim: ['#fff1c9', '#f0b53a'],
    path: '#f4e3c8',
    float: function(c, r, i) {
      A.dot(c, 0, -r * 0.5, r * 0.62, NEW_YEAR_COLORS[i % 5]);
      A.dot(c, -r * 0.2, -r * 0.74, r * 0.14, 'rgba(255, 255, 255, 0.65)');
    },
    charm: function(c, x, y, r, i) { A.star(c, x, y, r * 1.1, NEW_YEAR_COLORS[i % 4]); },
    sea: [[0.25, function(c, x, y, u) { A.star(c, x, y - u * 0.45, u * 0.5, '#ffd772'); }, 0.7], [0.62, function(c, x, y, u) { A.star(c, x, y - u * 0.45, u * 0.5, '#ff8fb4'); }, 0.5], [0.665, function(c, x, y, u) { A.star(c, x, y - u * 0.4, u * 0.5, '#7fe3e0'); }, 0.4]],
    tint: { stone: ['#ffffff', '#8b84d6'], berry: '#ffd772', flowers: ['#ff8fb4', '#ffd772'], card: ['#8f6fe6', '#6a45c4', '#3f2585'], shelf: ['#ff8fb4', '#7a52d6'] },
    emblem: function(c) { A.star(c, 0, 0.06, 1.02, '#fff1c9'); A.star(c, 0, 0.06, 0.76, '#ffc94d'); }
  }), {
    visitor: null,
    overHome: true,
    blooms: [NEW_YEAR_COLORS, ['#e08a00', '#d8437a', '#0f9aa0', '#7a52d6', '#d95f33']],
    windowColors: ['#a775ff', '#8f62ff', '#5fe6d2', '#b78cff', '#9a6bff', '#ff86d6', '#a775ff', '#ffffff'],
    fireworkSpots: [[0.27, 0.44], [0.73, 0.42], [0.2, 0.3], [0.79, 0.27], [0.32, 0.26], [0.68, 0.62], [0.25, 0.64]],
    hatLift: 0.14
  });

  // ---- The blue day ----------------------------------------------------------------------------------------------------

  const DEEP_BLUES = ['#1e78ff', '#3f8dff', '#0f5fe0', '#57a4ff', '#2b6bf0'];

  function ballTree(c, x, y, h, color) {
    A.line(c, [[x, y], [x, y - h * 0.5]], '#4a6fb8', h * 0.08);
    A.ball(c, x, y - h * 0.68, h * 0.32, color);
  }

  // Five, four, three, two, one. The top one is the fifteenth.
  function pyramid(c, x, y, r) {
    let n = 0;
    [5, 4, 3, 2, 1].forEach(function(many, row) {
      for (let i = 0; i < many; i++) {
        n += 1;
        const at = [x + (i - (many - 1) / 2) * r * 2, y - r - row * r * 1.74];
        A.ball(c, at[0], at[1], r * 0.98, n === 15 ? '#0a5cff' : DEEP_BLUES[(n * 2) % 5]);
        if (n === 15) A.fifteen(c, at[0], at[1], r * 1.05, '#ffffff');
      }
    });
  }

  function partyHat(c) {
    c.save();
    c.beginPath();
    c.moveTo(-0.44, 0.02);
    c.lineTo(0, -1.05);
    c.lineTo(0.44, 0.02);
    c.quadraticCurveTo(0, 0.16, -0.44, 0.02);
    c.closePath();
    outlined(c, '#2f8bff', '#0b3f99');
    c.clip();
    c.fillStyle = '#bfe0ff';
    [-0.2, -0.62].forEach(function(y) { A.shape(c, [[-0.6, y], [0.6, y - 0.2], [0.6, y - 0.05], [-0.6, y + 0.15]], '#bfe0ff'); });
    c.restore();
    A.fifteen(c, 0, -0.2, 0.3, '#ffffff', '#0b3f99');
    A.dot(c, 0, -1.05, 0.16, '#ffffff');
    A.dot(c, 0.03, -1.02, 0.11, '#d5eaff');
  }

  // Two number balloons on strings: a big 1 and a big 5.
  function bigFifteen(c, x, y, h) {
    A.line(c, [[x, y], [x - h * 0.2, y - h * 1.15]], '#ffffff', h * 0.014);
    A.line(c, [[x, y], [x + h * 0.16, y - h * 1.15]], '#ffffff', h * 0.014);
    A.fifteen(c, x, y - h * 1.5, h * 0.8, '#1e78ff', '#ffffff');
  }

  SEASON_LOOKS['blue-fifteen-day'] = dress({
    panorama: {
      sky: skyOf('blue-fifteen-day'),
      ground: ['#97c9ff', '#2a79d6', '#0549b2', '#071955'],
      metal: '#76bdff',
      lights: [[0.11, 0.76, 0.05, '#fef3cd'], [0.107, 0.55, 0.033, '#fff9ed'], [0.877, 0.198, 0.023, '#b9eeff'], [0.849, 0.28, 0.02, '#b9eeff']]
    },
    confetti: ['#1e78ff', '#57b0ff', '#ffffff', '#0f4fd0', '#9ad4ff'],
    confettiPicture: function(c) { A.ball(c, 0, 0, 0.92, '#1e78ff'); A.fifteen(c, 0, 0, 0.95, '#ffffff'); },
    bulbs: DEEP_BLUES,
    wire: '#0b3f99',
    // Balls that count to fifteen, over and over.
    bulb: hung(function(c, color, on, i) {
      const n = i % 15 + 1;
      A.ball(c, 0, 12, n === 15 ? 11 : 9, n === 15 ? '#ffffff' : color);
      A.count(c, n, 0, 12.5, n === 15 ? 14 : 11.5, n === 15 ? '#0a4fd8' : '#ffffff');
    }),
    moods: {
      day: { sky: ['#6fb1ff', '#a6d0ff', '#e3f1ff'], cloud: 'rgba(255, 255, 255, 0.92)', hills: ['#8fc0ff', '#78b0ff', '#5f9dfb', '#4788f0'] },
      dusk: { sky: ['#071a63', '#1746c4', '#4f93ff', '#b5dbff'], cloud: 'rgba(190, 220, 255, 0.35)', hills: ['#4a83ea', '#3b73de', '#2f63cb', '#2553b4'] },
      night: { sky: ['#040b30', '#0c2064', '#2147a6'], cloud: 'rgba(140, 180, 255, 0.2)', hills: ['#1f3f92', '#1a3681', '#162e70', '#122660'] }
    },
    heaven: ['#5aa5ff', '#e0f0ff'],
    fireworks: [['#4d9dff', '#9ad0ff', '#ffffff', '#2f6bff'], ['#1f55c9', '#2f7dff', '#0d3fa8', '#5a9bff']],
    tree: function(c, x, y, h, i, far, land) { ballTree(c, x, y, h, A.mix(DEEP_BLUES[i % 5], land, far)); },
    house: house('#dcecff', '#1557d6', '#0b3f99', '#ffffff', function(c) { A.fifteen(c, 0, -62, 13, '#1557d6'); }),
    big: function(c, x, y, h, dim, ground) {
      pyramid(c, x - h * 0.16, ground(x) + h * 0.04, h * 0.086);
      [[-0.68, 0.17, '#57b0ff', '#ffffff'], [-0.5, 0.12, '#0f4fd0', '#9ad4ff']].forEach(function(p) { A.present(c, x + p[0] * h, ground(x + p[0] * h) + h * 0.05, p[1] * h, p[2], p[3]); });
    },
    buddy: function(c, x, y, h) {
      bear(c, x, y, h, '#5f9df2', function() {
        A.ball(c, 0, -26, 17, '#0a5cff');
        A.fifteen(c, 0, -26, 17, '#ffffff');
      }, partyHat);
    },
    post: bigFifteen,
    bits: [function(c, x, y, u) { A.ball(c, x, y - u * 0.3, u * 0.3, '#1e78ff'); A.fifteen(c, x, y - u * 0.3, u * 0.3, '#ffffff'); },
      function(c, x, y, u) { flower(c, x, y - u * 0.24, u * 0.22, '#1e78ff', '#ffffff'); flower(c, x + u * 0.42, y - u * 0.12, u * 0.18, '#a6d4ff', '#0f4fd0'); },
      function(c, x, y, u) { A.present(c, x, y, u * 0.5, '#2f8bff', '#ffffff'); }],
    life: 'party',
    visitor: { size: 0.13, wide: 1.4, draw: balloon(['#1e78ff', '#57b0ff', '#0f4fd0'], function(c) { A.fifteen(c, 0, -106, 46, '#ffffff', '#0b3f99'); }, bearAboard) },
    hat: partyHat,
    tables: { tangram: ['#a9d0ff', '#12235c', '#7db4ff', '#1c3480'], dots: ['#bcdcff', '#132660'], write: ['#2f6fe0', '#0f2257'], paint: ['#3f85f0', '#112a66'] },
    trim: ['#ffffff', '#1e78ff'],
    path: '#d6e9ff',
    // A ball as big as a boat.
    float: function(c, r, i, t) {
      A.ball(c, 0, -r * 0.5, r * 0.82, DEEP_BLUES[i % 5]);
      c.save();
      c.translate(0, -r * 0.5);
      c.rotate(Math.sin(t * 0.7 + i) * 0.3);
      A.fifteen(c, 0, 0, r * 0.8, '#ffffff');
      c.restore();
    },
    charm: function(c, x, y, r, i) { A.ball(c, x, y, r * 1.1, i % 2 ? '#ffffff' : '#57b0ff'); },
    sea: [[0.245, function(c, x, y, u) { pyramid(c, x, y, u * 0.12); }, 1], [0.62, bigFifteen, 0.62], [0.665, function(c, x, y, u) { A.present(c, x, y, u, '#2f8bff', '#ffffff'); }, 0.3], [0.58, function(c, x, y, u) { A.ball(c, x, y - u * 0.5, u * 0.5, '#57b0ff'); }, 0.34]],
    tint: { stone: ['#ffffff', '#4f8fe6'], berry: '#bfe0ff', flowers: ['#0f5fe0', '#e3f1ff'], card: ['#3d8bff', '#1557d6', '#0b3f99'], shelf: ['#1e78ff', '#1149b5'] },
    emblem: function(c) { A.ball(c, 0, 0, 0.92, '#ffffff'); A.fifteen(c, 0, 0, 0.98, '#1557d6'); }
  });
})();
