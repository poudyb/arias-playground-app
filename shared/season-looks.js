// What each holiday looks like. shared/season.js puts it on the page; the
// drawings themselves are in shared/season-art.js. A look is made of
//   confetti   the colors of a right answer
//   lights     the string along the top: its colors and `bulb(c, color, on)`,
//              hanging from (0, 0), about 12 tall
//   scene      paints what is behind a page, once, and returns what in it glows
//   life       what is alive on the page, by its name in shared/season-life.js
//   fall       if it is something falling: how many, how fast, and how one is drawn
//   pile       and what that gathers into along the top of things
//   visitor    who passes by now and then
//   fireworks  their colors against a dark sky, and against a light one
//   hat        the brim 1 wide and centered on (0, 0)
//   pattern    one small print of it, about 1 across, for tables and wrapping
//   land       the ground in the games with a landscape, far to near, by day
// This file has Christmas; the other holidays are in shared/season-holidays.js.
const SEASON_LOOKS = (function() {
  const A = SEASON_ART;

  const WINTER = {
    day: { sky: ['#b9ddf5', '#d8ecfa', '#f1f8fe'], far: '#b3cee6', cap: '#eff7fd', hills: ['#d5e6f4', '#e4f0f9', '#f3f9fe', '#ffffff'], green: '#4b8f74', wood: '#8a6248', snow: '#ffffff' },
    dusk: { sky: ['#2c2a6b', '#6a4a9e', '#c77cb4', '#ffc7b0'], far: '#7a68ad', cap: '#d9c8ea', hills: ['#a99bd0', '#c3b7e0', '#dcd4ef', '#f3effb'], green: '#2f6a62', wood: '#5d4038', snow: '#f6f2fd' },
    night: { sky: ['#0a1130', '#16224f', '#2f3d75'], far: '#2b3a68', cap: '#5b6da0', hills: ['#33446f', '#435583', '#566a99', '#6d82b0'], green: '#1f4d48', wood: '#3b2c2a', snow: '#a9bbdc' }
  };

  // On a page with a keyboard across the bottom, `floor` is where that starts, as a
  // share of the height, so that what stands on the ground stands above it.
  function winterScene(c, w, full, spot) {
    if (spot.panorama) return evening(c, w, full, spot);
    const k = WINTER[spot.mood];
    const h = full * (spot.floor || 1);
    const s = Math.min(w, h);
    const land = spot.horizon * h;
    const down = h - land;
    const glows = [];
    A.sky(c, w, h, k.sky);
    if (spot.mood !== 'day') {
      A.stars(c, w, land, 5);
      A.moon(c, w * 0.88, h * 0.17, s * 0.036);
    }
    A.mountains(c, w, land + down * 0.12, Math.min(h * 0.24, land * 0.5), 11, k.far, k.cap);
    const layers = [land + down * 0.08, land + down * 0.26, land + down * 0.52, land + down * 0.8];
    const tall = down * 0.11;
    const rand = A.dice(3);
    const trees = function(n, layer, seed, size, from, to) {
      for (let i = 0; i < n; i++) {
        const x = w * (from + (to - from) * (i + 0.15 + rand() * 0.7) / n);
        A.pine(c, x, A.hillAt(x, layers[layer], w, tall, seed) + size * 0.03, size * (0.8 + rand() * 0.45), { green: A.mix(k.green, k.hills[0], 0.42 - layer * 0.16), trunk: k.wood, snowColor: k.snow });
      }
    };
    A.hill(c, w, h, layers[0], tall, 1.2, k.hills[0]);
    trees(Math.round(w / 70), 0, 1.2, s * 0.07, 0, 1);
    A.hill(c, w, h, layers[1], tall, 3.1, k.hills[1]);
    trees(4, 1, 3.1, s * 0.13, 0, 0.24);
    trees(4, 1, 3.1, s * 0.13, 0.78, 1);
    const home = { x: w * spot.cabin, s: s * (spot.bare ? 0.09 : 0.15) };
    home.y = A.hillAt(home.x, layers[1], w, tall, 3.1) + down * (spot.bare ? 0.03 : 0.12);
    A.hill(c, w, h, layers[2], tall, 5.4, k.hills[2]);
    const lit = A.cabin(c, home.x, spot.bare ? home.y : Math.max(home.y, A.hillAt(home.x, layers[2], w, tall, 5.4) + 4), home.s, spot.mood !== 'day');
    if (spot.mood !== 'day') lit.windows.forEach(function(g) { glows.push(g); });
    const smoke = lit.chimney;
    A.hill(c, w, full, layers[3], tall * 0.8, 7.7, k.hills[3]);
    // The big tree on one side and the snowman on the other, presents round the tree.
    const ground = function(x) { return A.hillAt(x, layers[3], w, tall * 0.8, 7.7) + down * 0.06; };
    if (spot.bare) return { glows: glows, smoke: smoke };
    const treeAt = w * spot.tree;
    const treeTall = Math.min(s * 0.4, h * 0.36);
    const bulbs = A.pine(c, treeAt, ground(treeAt), treeTall, { green: A.mix('#1f7a4d', k.hills[0], spot.mood === 'day' ? 0.06 : 0.2), lights: CHRISTMAS_BULBS, star: '#ffd54f', snowColor: k.snow });
    bulbs.forEach(function(b) { glows.push({ x: b.x, y: b.y, r: b.r * 1.5, color: b.color, blink: true }); });
    glows.push({ x: treeAt, y: ground(treeAt) - treeTall, r: treeTall * 0.08, color: '#ffe082' });
    [[-0.3, 0.13, '#e0404d', '#ffffff'], [0.27, 0.16, '#3f7fd1', '#ffd54f'], [-0.09, 0.11, '#ffc542', '#d9263a'], [0.1, 0.1, '#8e5bc0', '#ffffff']].forEach(function(p) {
      const x = treeAt + p[0] * treeTall;
      A.present(c, x, ground(x) + treeTall * 0.03, p[1] * treeTall, p[2], p[3]);
    });
    const manAt = w * spot.snowman;
    A.snowman(c, manAt, ground(manAt) + down * 0.03, Math.min(s * 0.21, h * 0.22));
    const lampAt = w * spot.lamp;
    A.lampPost(c, lampAt, ground(lampAt), s * 0.2).forEach(function(g) { glows.push(g); });
    return { glows: glows, smoke: smoke };
  }

  const CHRISTMAS_BULBS = ['#ff4b55', '#ffd23f', '#3ddc84', '#4aa8ff', '#ff8adf'];

  function evening(c, w, full, spot) {
    const art = spot.panorama;
    const glows = [];
    const home = spot.page === 'index';
    const height = home ? document.querySelector('.parent-panel').getBoundingClientRect().top + window.scrollY + 12 : full;
    const belowPage = spot.page === 'write' && w < full;
    const h = belowPage ? document.getElementById('marker-bar').offsetHeight * 1.35 : Math.min(height, w * (home ? 0.5 : 0.34));
    const y = height - h;
    const span = Math.min(w * 0.25, h * 0.75);
    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#081937');
    sky.addColorStop(0.7, '#1a4677');
    sky.addColorStop(1, '#6390b8');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, full);
    A.stars(c, w, y + 16, 7);
    if (art.naturalWidth) {
      const piece = function(from, part, left, width) {
        c.drawImage(art, from * art.naturalWidth, 0, part * art.naturalWidth, art.naturalHeight, left, y, width, h);
      };
      piece(0.25, 0.5, span - 1, w - 2 * span + 2);
      piece(0, 0.25, 0, span);
      piece(0.75, 0.25, w - span, span);
      if (y > 0) {
        const fade = c.createLinearGradient(0, y, 0, y + h * 0.19);
        fade.addColorStop(0, '#0b254d');
        fade.addColorStop(1, 'rgba(11,37,77,0)');
        c.fillStyle = fade;
        c.fillRect(0, y, w, h * 0.19);
        const haze = c.createLinearGradient(0, y * 0.55, 0, y);
        haze.addColorStop(0, 'rgba(11,37,77,0)');
        haze.addColorStop(1, '#0b254d');
        c.fillStyle = haze;
        c.fillRect(0, 0, w, y + 1);
      }
      [[0.11, 0.75, 0.048], [0.058, 0.76, 0.026], [0.137, 0.63, 0.026], [0.915, 0.31, 0.052],
        [0.891, 0.59, 0.02], [0.942, 0.47, 0.019], [0.868, 0.73, 0.021], [0.956, 0.57, 0.018], [0.969, 0.76, 0.02]].forEach(function(p, i) {
        glows.push({ x: p[0] < 0.5 ? p[0] * span * 4 : w - (1 - p[0]) * span * 4, y: y + p[1] * h, r: h * p[2], color: '#ffcf68', blink: i > 2 });
      });
    }
    if (home) {
      c.fillStyle = '#8bafe1';
      c.fillRect(0, height, w, full);
      const dusk = c.createLinearGradient(0, height - 22, 0, full);
      dusk.addColorStop(0, '#8bafe100');
      dusk.addColorStop(0.05, '#658ac1');
      dusk.addColorStop(0.5, '#254779');
      dusk.addColorStop(1, '#112747');
      c.fillStyle = dusk;
      c.fillRect(0, height - 22, w, full);
    }
    if (spot.mood === 'night') {
      c.fillStyle = 'rgba(7, 19, 46, 0.29)';
      c.fillRect(0, 0, w, full);
    }
    const flight = home ? { y: height * 0.83, size: Math.min(36, height * 0.105) }
      : { y: full * 0.29, size: Math.min(w * 0.037, full * 0.056) };
    return { glows: glows, flight: flight };
  }

  function crystal(type) {
    return function(c) {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        c.rotate(Math.PI / 3);
        c.moveTo(0, 0);
        c.lineTo(0, -1);
        if (type === 'star') {
          c.moveTo(0, -0.66);
          c.lineTo(0.2, -0.34);
          c.lineTo(0.57, -0.33);
        } else {
          for (const side of [-1, 1]) {
            if (type === 'fern') {
              c.moveTo(0, -0.31);
              c.lineTo(side * 0.29, -0.49);
            }
            c.moveTo(0, -0.58);
            c.lineTo(side * 0.29, -0.77);
            if (type === 'lace') {
              c.moveTo(0, -0.38);
              c.lineTo(side * 0.23, -0.13);
              c.lineTo(0, 0);
            }
          }
        }
      }
      c.strokeStyle = 'rgba(48,103,163,0.38)';
      c.lineWidth = 0.21;
      c.stroke();
      c.strokeStyle = '#f9fdff';
      c.lineWidth = type === 'star' ? 0.156 : 0.115;
      c.stroke();
    };
  }

  function snowPile(c, tops, lows, step, night) {
    const curve = function(points, back) {
      const last = points.length - 1;
      const dir = back ? -1 : 1;
      const end = back ? 0 : last;
      for (let k = back ? last : 0; k !== end; k += dir) {
        c.quadraticCurveTo(k * step, points[k], (k + dir / 2) * step, (points[k] + points[k + dir]) / 2);
      }
      c.lineTo(end * step, points[end]);
    };
    const base = night ? '#91afd4' : '#accfea';
    const ice = night ? '#d2e6fc' : '#f3faff';
    c.beginPath();
    c.moveTo(0, tops[0]);
    curve(tops, false);
    curve(lows, true);
    c.closePath();
    c.fillStyle = base;
    c.fill();
    c.clip();
    c.beginPath();
    c.moveTo(0, tops[0]);
    curve(tops, false);
    curve(lows.map(function(y, i) { return y - (y - tops[i]) * 0.25; }), true);
    c.fillStyle = ice;
    c.fill();
    c.beginPath();
    c.moveTo(0, tops[0]);
    curve(tops, false);
    curve(tops.map(function(y, i) { return y + (lows[i] - y) * 0.41; }), true);
    c.fillStyle = night ? '#e9f4ff' : '#ffffff';
    c.fill();
  }

  function yard(c, w, h, t, top) {
    const u = Math.min(w, h) * 0.075;
    [[0.05, 0.62, 'cane'], [0.12, 0.3, 'gift', '#e0404d', '#ffffff'], [0.2, 0.75, 'gift', '#3f7fd1', '#ffd54f'], [0.27, 0.3, 'cane'], [0.33, 0.8, 'gift', '#2e9460', '#ffd54f'],
      [0.68, 0.75, 'gift', '#8e5bc0', '#ffffff'], [0.73, 0.3, 'cane'], [0.8, 0.7, 'gift', '#ffc542', '#d9263a'], [0.88, 0.32, 'man'], [0.96, 0.72, 'cane']].forEach(function(p, i) {
      const x = w * p[0];
      const y = h * (top + (1 - top) * p[1]) + u * 0.4;
      if (p[2] === 'cane') A.candyCane(c, x, y, u * 1.05, i % 2 ? 0.12 : -0.14);
      else if (p[2] === 'man') A.snowman(c, x, y, u * 1.5);
      else A.present(c, x, y, u * 0.72, p[3], p[4]);
    });
  }

  // The far shore, and a few floes on the water in front of it. The page draws its
  // water over their feet.
  function winterShore(c, w, y, u, t, night, waveAt) {
    const k = WINTER[night ? 'night' : 'day'];
    A.mountains(c, w, y + 6, u * 0.85, 21, k.far, k.cap);
    c.fillStyle = k.hills[1];
    c.beginPath();
    c.ellipse(w * 0.13, y + 6, u * 1.6, u * 0.36, 0, 0, A.TAU);
    c.ellipse(w * 0.27, y + 6, u * 0.8, u * 0.2, 0, 0, A.TAU);
    c.ellipse(w * 0.93, y + 6, u * 1.1, u * 0.26, 0, 0, A.TAU);
    c.fill();
    [[0.045, 0.6], [0.085, 0.75], [0.24, 0.5], [0.275, 0.4], [0.88, 0.5], [0.965, 0.7]].forEach(function(p) { A.pine(c, w * p[0], y - u * 0.1, u * p[1], { green: k.green, snowColor: k.snow }); });
    A.cabin(c, w * 0.155, y - u * 0.2, u * 0.62, night);
    [[0.36, 0.5, 0], [0.8, 0.62, 1], [0.6, 0.34, 2]].forEach(function(f, i) {
      const x = w * f[0] + Math.sin(t * 0.16 + i * 2) * u * 0.5;
      const at = y + waveAt(x);
      const r = u * f[1];
      c.save();
      c.translate(x, at);
      c.rotate(Math.sin(t * 0.9 + i) * 0.03);
      A.shape(c, [[-r, -r * 0.05], [-r * 0.72, -r * 0.2], [r * 0.66, -r * 0.24], [r, -r * 0.04], [r * 0.7, r * 0.3], [-r * 0.7, r * 0.3]], night ? '#7f9cc4' : '#a9d3ee');
      A.shape(c, [[-r, -r * 0.05], [-r * 0.72, -r * 0.24], [r * 0.66, -r * 0.28], [r, -r * 0.04], [r * 0.3, r * 0.04], [-r * 0.4, r * 0.03]], night ? '#c3d3ec' : '#ffffff');
      if (i < 2) A.penguin(c, (i ? -0.15 : 0.1) * r, -r * 0.12, u * (i ? 0.52 : 0.4), t + i * 2);
      c.restore();
    });
  }

  // Lights along the side of the boat and snow along its edge. (0, 0) is its middle.
  function winterBoat(c, s, t, night) {
    c.strokeStyle = night ? '#d3e0f2' : '#ffffff';
    c.lineCap = 'round';
    c.lineWidth = s * 0.07;
    c.beginPath();
    c.moveTo(-s * 0.8, -s * 0.255);
    c.quadraticCurveTo(0, -s * 0.075, s * 0.8, -s * 0.255);
    c.stroke();
    for (let i = 0; i < 9; i++) {
      const f = i / 8 * 2 - 1;
      const on = Math.sin(t * 2 + i * 2.4) > -0.3;
      A.dot(c, f * s * 0.72, s * (0.075 - f * f * 0.12), s * 0.034, on ? CHRISTMAS_BULBS[i % 5] : A.mix(CHRISTMAS_BULBS[i % 5], '#402030', 0.45));
    }
  }

  function winterSeabed(c, w, y, u, t, night) {
    A.candyCane(c, w * 0.245, y + u * 0.1, u * 0.85, -0.16);
    A.candyCane(c, w * 0.275, y + u * 0.13, u * 0.6, 0.2);
    A.pine(c, w * 0.62, y + u * 0.12, u * 1.15, { green: night ? '#1a6148' : '#17855a', snow: false, star: '#ffd54f', lights: CHRISTMAS_BULBS });
    A.present(c, w * 0.665, y + u * 0.16, u * 0.3, '#e0404d', '#ffffff');
    A.present(c, w * 0.585, y + u * 0.15, u * 0.24, '#ffc542', '#d9263a');
  }

  return {
    christmas: {
      confetti: ['#e02b3c', '#1f9d55', '#ffd54f', '#ffffff', '#7cc8ff'],
      confettiPicture: function(c) { A.snowflake(c, 0, 0, 0.92, '#8fc7ee', 0, 0.3); A.snowflake(c, 0, 0, 0.88, '#ffffff', 0, 0.18); },
      panorama: 'assets/christmas.webp',
      lights: {
        colors: ['#ffce71', '#ffedb4', '#ffc569', '#ffe4a4'],
        wire: '#24463f',
        gap: 48,
        bulb: function(c, color, on, i, t) {
          c.scale(0.9, 0.9);
          A.box(c, -2.1, -1.4, 4.2, 5, 1, '#3f453a');
          A.box(c, -2.4, 2, 4.8, 2, 0.8, '#c99352');
          const glow = 0.72 + 0.22 * Math.cos(t * 1.7 + i * 0.86);
          const light = c.createRadialGradient(0, 9, 1, 0, 9, 22);
          light.addColorStop(0, color);
          light.addColorStop(0.3, '#ffb44155');
          light.addColorStop(1, '#ffbf3f00');
          c.globalAlpha = glow;
          c.fillStyle = light;
          c.fillRect(-22, -13, 44, 44);
          c.globalAlpha = 1;
          A.dot(c, 0, 9, 3.2, color, 5.8);
          A.dot(c, -0.45, 8, 2, '#fffbe2', 3.9);
        },
        dull: true
      },
      scene: winterScene,
      life: 'drift',
      snow: true,
      fall: {
        behind: 70,
        front: 38,
        speed: [34, 83],
        sway: 22,
        kinds: [crystal('star'), crystal('fern'), crystal('lace')],
        make: function(p, rand) {
          p.kind = Math.floor(rand() * 3);
          p.r = p.front ? 5.5 + rand() * 6.5 : 2.8 + rand() * 4;
          p.turn = rand() * A.TAU;
          p.spin = (rand() - 0.5) * 1.1;
          p.light = p.front ? 0.61 + rand() * 0.34 : 0.32 + rand() * 0.5;
        },
        draw: function(c, flakes, sprite) {
          flakes.forEach(function(p) {
            const r = p.r * 1.25;
            const tilt = 0.78 + 0.22 * Math.sin(p.wave);
            c.save();
            c.globalAlpha = p.light * (p.puff ? Math.max(0, 1 - p.life / 0.9) : 1);
            c.translate(p.x, p.y);
            c.rotate(p.turn);
            c.scale(1, tilt);
            c.drawImage(sprite, p.kind * 48, 0, 48, 48, -r, -r, r * 2, r * 2);
            c.restore();
          });
        }
      },
      pile: { draw: snowPile, deep: 1.1 },
      visitor: { first: 7, every: 48, takes: 13, size: 0.085, draw: A.sleigh, wide: 5.2 },
      hat: A.santaHat,
      tables: {
        tangram: ['#c3dcee', '#1c2c48', '#a9cbe4', '#2a4066'],
        dots: ['#cfdcf6', '#1f2748'],
        write: ['#0c2952', '#071930'],
        paint: ['#35686c', '#163446']
      },
      trim: ['#76a5be', '#e7f4fb'],
      coil: [['#785127', 7], ['#e4b975', 4.5], ['#ffe6ac', 1.6]],
      land: ['#dbe8f4', '#e7f0f9', '#f1f7fc', '#fbfdff'],
      path: '#ead9c0',
      woods: function(c, w, y, size, night) {
        [0.03, 0.075, 0.13, 0.34, 0.39, 0.63, 0.67, 0.86, 0.915, 0.97].forEach(function(at, i) {
          A.pine(c, w * at, y + (i % 3) * size * 0.08, size * (0.7 + (i * 0.37 % 1) * 0.5), { green: night ? '#254c4a' : '#5b9c82', snowColor: night ? '#8fa3c8' : '#ffffff' });
        });
      },
      // What stands about on the ground near the front, where there were flowers.
      yard: yard,
      shore: winterShore,
      boat: winterBoat,
      seabed: winterSeabed,
      frost: 4,
      bells: true
    }
  };
})();
