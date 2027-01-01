// Dresses the page up for the holiday that shared/season-days.js found, if there
// is one. On an ordinary day SEASON.on is false and nothing here runs.
//
// What it adds never takes a tap and never changes a game: a scene behind the
// page, a string of lights along the top (behind the buttons there), and whatever is
// alive in that season (shared/season-life.js): what moves in the air, and what lies
// along the top edge of every button and card. The games that draw their whole page
// on a canvas ask SEASON for the colors and hats they need.
const SEASON = (function() {
  const root = document.documentElement;
  const key = root.getAttribute('data-holiday');
  const look = SEASON_LOOKS[key] || null;
  const nothing = function() {};
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Where the scene goes on each page. `behind`: the whole page sits on it. A page
  // whose game covers the screen has none, unless it hands over a box for one.
  // `horizon` is how far down the land starts.
  const PAGES = {
    index: { horizon: 0.7, mood: 'dusk' },
    clock: { horizon: 0.66, mood: 'night' },
    memory: {},
    calculator: {},
    alphabet: { behind: true, horizon: 0.36, floor: 0.6 },
    numbers: { behind: true, horizon: 0.36, floor: 0.6 },
    spelling: { behind: true, horizon: 0.42, floor: 0.66 },
    // Nothing may stand near her row of stones that she could take for part of it.
    walk: { inside: '.walk-stage', horizon: 0.62, bare: true, cabin: 0.4 },
    maze: {},
    write: {},
    paint: {},
    light: {},
    tangram: {},
    dots: {},
    fishing: {},
    'animal-friends': {}
  };
  const page = (/([a-z-]+)\.html$/.exec(window.location.pathname) || ['', 'index'])[1];
  const spot = Object.assign({ horizon: 0.6, cabin: 0.125, tree: 0.93, snowman: 0.045, lamp: 0.83 }, PAGES[page] || { behind: true });

  // Everything snow can settle on, and how high it lies on the page. A pile must be
  // under whatever can open over the thing it lies on.
  const LEDGES = [
    ['.home-btn', 151], ['.mode-track', 101], ['.who-btn', 101], ['.who-card', 121], ['.session-end-card', 301],
    ['.game-tile', 5], ['.parent-panel', 5],
    ['.grid-btn, .animal-tile, .shape-tile, .color-tile, .opposite-tile, .match-choice, .memory-card, .clock-face, .clock-option', 20],
    ['.key, .choice, .calc, .dots-board, .hunt-stage, .paint-box, .paint-wash, .wish-card, .puzzle-btn', 20]
  ];
  const ANY_LEDGE = LEDGES.map(function(ledge) { return ledge[0]; }).join(', ');
  const FRAME_MS = 32;
  const LOOK_EVERY_MS = 260;
  const PILE_STEP = 5;
  const A_PRESS = 12;

  if (!look) {
    return { on: false, passBy: nothing, wear: nothing, wearing: nothing, cheer: nothing, wearOn: function(img) { return img; } };
  }

  const panorama = seasonPainting;
  const preview = new Image();
  if (panorama) {
    spot.behind = true;
    preview.src = SEASON_PREVIEWS[document.documentElement.getAttribute('data-holiday')];
  }
  const sheltered = !!(spot.behind || look.tables && look.tables[page]) && !(look.overHome && page === 'index');

  // ---- Small pictures other things use ------------------------------------------------

  function picture(size, draw) {
    const el = document.createElement('canvas');
    el.width = el.height = size;
    const c = el.getContext('2d');
    c.scale(size, size);
    draw(c);
    return el;
  }

  // Several small pictures side by side.
  function strip(size, draws) {
    const el = document.createElement('canvas');
    el.width = size * draws.length;
    el.height = size;
    const c = el.getContext('2d');
    draws.forEach(function(draw, i) {
      c.save();
      c.translate(size * (i + 0.5), size / 2);
      c.scale(size * 0.4, size * 0.4);
      draw(c);
      c.restore();
    });
    return el;
  }

  function centered(draw) {
    return function(c) {
      c.translate(0.5, 0.5);
      c.scale(0.5, 0.5);
      draw(c);
    };
  }

  // The garden characters are pictures, so a hat for one is a clear picture of the
  // same drawing, half as big again, with only the hat in it: a hat stands higher
  // than some of the pictures do. [x, y, width, turn], in 300ths.
  const HEADS = {
    cat: [262, 121, 42, 0.12], girl: [173, 24, 56, 0.05], pig: [240, 100, 52, 0.2], hen: [234, 54, 40, 0.1],
    dog: [240, 66, 46, 0.1], cow: [238, 82, 46, 0.15], owl: [166, 32, 92, 0], fox: [253, 105, 44, 0.12]
  };
  const hats = {};
  const sharpness = Math.min(2, window.devicePixelRatio || 1);

  function wearing(name) {
    const head = HEADS[name];
    if (!head || !look.hat) return null;
    if (!hats[name]) {
      hats[name] = picture(450, function(c) {
        c.scale(1 / 450, 1 / 450);
        c.translate(head[0] + 75, head[1] + 75);
        c.rotate(head[3]);
        c.scale(head[2], head[2]);
        look.hat(c);
      });
    }
    return hats[name];
  }

  const table = look.tables && look.tables[page];

  function tableColor() {
    return table[dark.matches ? 1 : 0];
  }

  function trim(c) {
    c.save();
    c.lineWidth = 3;
    c.strokeStyle = look.trim[0];
    c.stroke();
    c.lineWidth = 1.5;
    c.strokeStyle = look.trim[1];
    c.stroke();
    c.restore();
  }

  // Light colors show against a dark sky, and deep ones against a light one.
  function fireColors() {
    return (look.blooms || look.fireworks)[panorama || night || spot.mood ? 0 : 1];
  }

  // Rockets going up one after another and opening, each place in the sky with its
  // own beat. The same moment always looks the same, so there is nothing to keep.
  function drawFireworks(c, w, h, t) {
    if (!look.fireworks || still) return;
    const colors = fireColors();
    const A = SEASON_ART;
    const positions = panorama ? [0.115, 0.89, 0.205, 0.795] : [0.17, 0.42, 0.68, 0.86];
    positions.forEach(function(at, i) {
      const every = 3.1 + i * 0.83;
      const count = Math.floor((t + i * 1.3) / every);
      const u = (t + i * 1.3) / every - count;
      const rand = A.dice(count * 17 + i * 5 + 3);
      const x = w * (at + (rand() - 0.5) * (panorama ? 0.07 : 0.16));
      const top = h * (panorama ? 0.32 + rand() * 0.31 : 0.12 + rand() * 0.42);
      const color = colors[Math.floor(rand() * colors.length)];
      const second = colors[Math.floor(rand() * colors.length)];
      const wide = Math.min(w, h * 1.6) * (0.1 + rand() * 0.07);
      if (u < 0.24) {
        const up = 1 - Math.pow(1 - u / 0.24, 2);
        const y = h * 1.05 + (top - h * 1.05) * up;
        A.line(c, [[x, y + h * 0.07 * (1 - up)], [x, y]], '#ffe9b0', 2.4);
        return;
      }
      const v = (u - 0.24) / 0.76;
      const out = 1 - Math.pow(1 - Math.min(1, v * 1.25), 3);
      const flash = c.createRadialGradient(x, top, 0, x, top, wide * 1.4);
      flash.addColorStop(0, '#fff3c4');
      flash.addColorStop(0.25, color);
      flash.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.globalAlpha = Math.max(0, 0.5 - v * 1.6);
      c.fillStyle = flash;
      c.fillRect(x - wide * 1.4, top - wide * 1.4, wide * 2.8, wide * 2.8);
      c.globalAlpha = Math.max(0, 1 - Math.pow(v, 2.4));
      c.lineCap = 'round';
      const arms = 18 + i * 2;
      [[1, color], [0.6, second]].forEach(function(ring) {
        c.strokeStyle = c.fillStyle = ring[1];
        c.lineWidth = Math.max(2.2, wide * 0.036);
        c.beginPath();
        for (let k = 0; k < arms; k++) {
          const a = (k + ring[0]) / arms * SEASON_ART.TAU;
          const far = wide * ring[0] * out;
          const near = far * (0.62 + v * 0.3);
          const drop = wide * 0.5 * v * v;
          c.moveTo(x + Math.cos(a) * near, top + Math.sin(a) * near + drop * 0.7);
          c.lineTo(x + Math.cos(a) * far, top + Math.sin(a) * far + drop);
        }
        c.stroke();
        // Each arm ends in a spark.
        c.beginPath();
        for (let k = 0; k < arms; k++) {
          const a = (k + ring[0]) / arms * SEASON_ART.TAU;
          const far = wide * ring[0] * out;
          const r = wide * 0.034 * (1 - v * 0.4);
          c.moveTo(x + Math.cos(a) * far + r, top + Math.sin(a) * far + wide * 0.5 * v * v);
          c.arc(x + Math.cos(a) * far, top + Math.sin(a) * far + wide * 0.5 * v * v, r, 0, SEASON_ART.TAU);
        }
        c.fill();
      });
      c.globalAlpha = 1;
    });
  }

  // Whoever passes by, for a game that draws its own sky. `t` is any clock in seconds.
  function passBy(c, w, y, size, t) {
    drawFireworks(c, w, y * 2, t);
    visit(c, w, y, size, t);
  }

  function visit(c, w, y, size, t) {
    const v = look.visitor;
    if (!v) return;
    if (!v || still) return;
    const u = ((t - v.first) % v.every) / v.takes;
    if (t < v.first || u > 1) return;
    const side = Math.floor((t - v.first) / v.every) % 2 ? -1 : 1;
    const long = size * v.wide;
    v.draw(c, side > 0 ? -long + (w + long * 2) * u : w + long - (w + long * 2) * u, y + Math.sin(u * Math.PI * 2) * size * 0.35, size, t, side);
  }

  function setPictures() {
    if (table) root.style.setProperty('--season-table', tableColor());
    root.style.setProperty('--season-ink', look.panorama.sky[1]);
    if (look.tint) setTint();
  }

  // The colors styles/season.css dresses the garden games, the memory cards and the
  // paint shelf in. They come from the land the season has everywhere else.
  function setTint() {
    const dim = function(color) { return dark.matches ? SEASON_ART.mix(color, '#161d3d', 0.58) : color; };
    const land = look.land;
    const tint = look.tint;
    const heaven = look.heaven || ['#7fcff5', '#ffffff'];
    const all = {
      ground: dim(land[1]), 'ground-top': dim(land[3]), 'ground-low': dim(land[0]), 'ground-edge': dim(SEASON_ART.mix(land[3], '#3a3050', 0.18)),
      field: dim(land[1]), 'field-shade': dim(land[2]), 'field-light': dim(SEASON_ART.mix(land[0], '#ffffff', 0.3)),
      stone: tint.stone[0], 'stone-edge': tint.stone[1], berry: tint.berry, 'flower-a': tint.flowers[0], 'flower-b': tint.flowers[1],
      'card-a': tint.card[0], 'card-b': tint.card[1], 'card-edge': tint.card[2], 'shelf-a': tint.shelf[0], 'shelf-b': tint.shelf[1],
      strip: dark.matches ? '#1b2352' : heaven[0]
    };
    Object.keys(all).forEach(function(name) { root.style.setProperty('--season-' + name, all[name]); });
    root.style.setProperty('--season-emblem', 'url(' + picture(160, function(c) {
      c.translate(0.5, 0.5);
      c.scale(0.42, 0.42);
      look.emblem(c);
    }).toDataURL() + ')');
  }

  // ---- Layers ----------------------------------------------------------------------------

  function layer(name, parent) {
    const el = document.createElement('canvas');
    el.className = 'season-layer season-' + name;
    el.setAttribute('aria-hidden', 'true');
    (parent || document.body).insertBefore(el, (parent || document.body).firstChild);
    return el;
  }

  function fit(el, w, h, sharp) {
    el.width = Math.max(1, Math.round(w * sharp));
    el.height = Math.max(1, Math.round(h * sharp));
    const c = el.getContext('2d');
    c.setTransform(sharp, 0, 0, sharp, 0, 0);
    return c;
  }

  let view = { w: 0, h: 0 };
  let night = dark.matches;
  let sceneEl = null;
  let air = null;
  let front = null;
  let scene = null;
  let insideEl = null;

  function paintScene(c, w, full, mood) {
    const palette = look.panorama;
    const [zenith, seam, middle, low] = palette.sky;
    const ground = palette.ground;
    const glows = [];
    let panes = null;
    const home = page === 'index';
    const height = home ? document.getElementById('games').getBoundingClientRect().top + window.scrollY + 12 : full;
    const belowPage = page === 'write' && w < full;
    const h = belowPage ? document.getElementById('marker-bar').offsetHeight * 1.35 : Math.min(height, w * (home ? palette.widest || 0.5 : 0.34));
    const y = height - h;
    const span = Math.min(w * 0.25, h * 0.75);
    const sky = c.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, zenith);
    sky.addColorStop(0.7, middle);
    sky.addColorStop(1, low);
    c.fillStyle = sky;
    c.fillRect(0, 0, w, full);
    SEASON_ART.stars(c, w, y + 16, 7);
    const painting = panorama.naturalWidth ? panorama : preview;
    if (painting.naturalWidth) {
      const piece = function(from, part, left, width) {
        c.drawImage(painting, from * painting.naturalWidth, 0, part * painting.naturalWidth, painting.naturalHeight, left, y, width, h);
      };
      piece(0.25, 0.5, span - 1, w - 2 * span + 2);
      piece(0, 0.25, 0, span);
      piece(0.75, 0.25, w - span, span);
      if (y > 0) {
        const fade = c.createLinearGradient(0, y, 0, y + h * 0.19);
        fade.addColorStop(0, seam);
        fade.addColorStop(1, seam + '00');
        c.fillStyle = fade;
        c.fillRect(0, y, w, h * 0.19);
        const haze = c.createLinearGradient(0, y * 0.55, 0, y);
        haze.addColorStop(0, seam + '00');
        haze.addColorStop(1, seam);
        c.fillStyle = haze;
        c.fillRect(0, 0, w, y + 1);
      }
      palette.lights.forEach(function(p, i) {
        const x = p[0] < 0.5 ? p[0] * span * 4 : w - (1 - p[0]) * span * 4;
        glows.push({ x: x, y: y + p[1] * h, r: h * p[2], color: p[3] || '#ffcf68', blink: i > 2 });
      });
      if (palette.restless) {
        const rand = SEASON_ART.dice(31);
        const paned = function(p) {
          return { x: p[0] * span * 4, y: y + p[1] * h, w: span * 0.026 * (p[2] || 1), h: h * 0.025 * (p[2] || 1), beat: rand() };
        };
        panes = palette.restless.map(paned);
        c.fillStyle = '#ffc861';
        palette.calm.map(paned).forEach(function(pane) {
          c.globalAlpha = 0.45 + 0.4 * pane.beat;
          lightWindow(c, pane);
        });
        c.globalAlpha = 1;
      }
    }
    if (home) {
      c.fillStyle = ground[0];
      c.fillRect(0, height, w, full);
      const dusk = c.createLinearGradient(0, height - 22, 0, full);
      dusk.addColorStop(0, ground[0] + '00');
      dusk.addColorStop(0.05, ground[1]);
      dusk.addColorStop(0.5, ground[2]);
      dusk.addColorStop(1, ground[3]);
      c.fillStyle = dusk;
      c.fillRect(0, height - 22, w, full);
    }
    if (mood === 'night') {
      c.fillStyle = 'rgba(7, 19, 46, 0.29)';
      c.fillRect(0, 0, w, full);
    }
    let caption = null;
    if (home) {
      const title = document.querySelector('.portal-title').getBoundingClientRect();
      const sub = document.querySelector('.portal-sub').getBoundingClientRect();
      caption = { x: title.left + title.width / 2, y: (title.top + sub.bottom) / 2 + window.scrollY, w: title.width, h: sub.bottom - title.top };
    }
    const flight = home ? { y: height * 0.83, size: Math.min(36, height * 0.105) }
      : { y: full * 0.29, size: Math.min(w * 0.037, full * 0.056) };
    return { glows: glows, panes: panes, flight: flight, caption: caption, sky: home ? height * 0.79 : full * spot.horizon };
  }

  function drawScenes() {
    const mood = night ? 'night' : spot.mood || 'day';
    scene = null;
    if (sceneEl) {
      const c = fit(sceneEl, view.w, view.h, sharpness);
      scene = panorama ? paintScene(c, view.w, view.h, mood) : look.scene(c, view.w, view.h, Object.assign({}, spot, { mood: mood }));
    }
    if (insideEl) {
      const box = insideEl.parentNode.getBoundingClientRect();
      look.scene(fit(insideEl, box.width, box.height, sharpness), box.width, box.height, Object.assign({}, spot, { mood: mood }));
    }
  }

  // ---- What lies along the top of things ----------------------------------------------------------

  const piles = new Map();
  let ledgeBox = null;
  let shelf = null;

  function restOn(canvas, box, radius) {
    shelf = { canvas: canvas, box: box, radius: radius };
  }

  function inPageAt(el) {
    const r = el.getBoundingClientRect();
    if (shelf && shelf.canvas === el) {
      const left = r.left + shelf.box.x;
      const top = r.top + shelf.box.y;
      return { left: left, top: top, x: left + window.scrollX, y: top + window.scrollY, w: shelf.box.w, h: shelf.box.h };
    }
    return { x: r.left + window.pageXOffset, y: r.top + window.pageYOffset, w: r.width, h: r.height, top: r.top, left: r.left };
  }

  function newPile(el, z) {
    const canvas = document.createElement('canvas');
    canvas.className = 'season-pile';
    canvas.style.zIndex = z;
    ledgeBox.appendChild(canvas);
    return { el: el, z: z, canvas: canvas, at: null, heap: [], full: still ? 1 : look.snow ? 0.2 : 0.4 + Math.random() * 0.2, grown: still ? 1 : 0.3 + Math.random() * 0.25, shown: false, stale: true, seed: Math.random() * 60 };
  }

  function sizePile(pile, at) {
    const style = window.getComputedStyle(pile.el);
    const w = at.w;
    pile.round = Math.min(parseFloat(style.borderTopLeftRadius) || 0, at.h / 2, w / 2);
    if (/%/.test(style.borderTopLeftRadius)) pile.round = Math.min(at.h, w) / 2;
    if (shelf && shelf.canvas === pile.el) {
      pile.round = shelf.radius;
      pile.rings = shelf.box.rings;
    }
    pile.deep = Math.max(4, Math.min(19, at.h * 0.13, w * 0.12)) * life.edge.deep;
    pile.inset = pile.round * 0.3;
    const n = Math.max(4, Math.ceil((w - pile.inset * 2) / PILE_STEP) + 1);
    if (pile.heap.length !== n) {
      pile.heap = [];
      for (let i = 0; i < n; i++) {
        const roll = look.snow ? 0.7 + 0.28 * Math.sin(i * 0.21 + pile.seed) + 0.18 * Math.cos(i * 0.57) : 0.75 + 0.25 * Math.sin(i * 0.7 + pile.seed);
        pile.heap.push(pile.full * roll);
      }
    }
    pile.step = (w - pile.inset * 2) / (n - 1);
    pile.along = w - pile.inset * 2;
    pile.up = Math.ceil(pile.deep * life.edge.up) + 3;
    pile.down = Math.ceil(pile.round * 0.5 + pile.deep * life.edge.down) + 4;
    pile.ctx = fit(pile.canvas, pile.along, pile.up + pile.down, sharpness);
    pile.canvas.style.height = pile.up + pile.down + 'px';
    pile.w = w;
    pile.h = at.h;
    // How far the rounded corner has dropped away, that far along.
    pile.arc = function(x) {
      const r = pile.round;
      const at = Math.min(x, pile.along - x) + pile.inset;
      return at < r ? r - Math.sqrt(Math.max(0, r * r - (r - at) * (r - at))) : 0;
    };
    // Nothing on it grows over a word or a picture just above: what would is shorter.
    let clear = pile.deep * life.edge.up;
    boxes().forEach(function(box) {
      const low = box.at.bottom;
      if (box.thing || box.at.right < at.left || box.at.left > at.left + w || low > at.top + 2 || at.top - low > clear) return;
      clear = Math.max(0, at.top - low - 1);
    });
    pile.short = Math.max(0.3, clear / (pile.deep * life.edge.up));
    if (look.snow || page === 'index') {
      pile.deep *= pile.short;
      pile.short = 1;
    }
    if (shelf && shelf.canvas === pile.el) pile.deep = Math.min(pile.deep, 14, 12 / life.edge.down);
    pile.stale = true;
  }

  function drawPile(pile) {
    const c = pile.ctx;
    c.clearRect(0, 0, pile.w, pile.up + pile.down);
    c.save();
    c.translate(0, pile.up);
    life.edge.draw(c, pile, night);
    c.restore();
    pile.stale = false;
  }

  function isThere(el, at) {
    if (at.w < 26 || at.h < 18 || !at.w) return false;
    const style = window.getComputedStyle(el);
    return style.visibility !== 'hidden' && style.opacity > 0.35;
  }

  function lookForLedges() {
    const seen = new Set();
    function place(el, z) {
      const at = inPageAt(el);
      // A clock on a card: the snow is on the card.
      if (el.parentNode.closest(ANY_LEDGE) || !isThere(el, at)) return;
      seen.add(el);
      let pile = piles.get(el);
      if (!pile) {
        pile = newPile(el, z);
        piles.set(el, pile);
      }
      const last = pile.at;
      const by = last ? Math.max(Math.abs(last.x - at.x), Math.abs(last.y - at.y), Math.abs(last.w - at.w), Math.abs(last.h - at.h)) : 0;
      if (pile.shown && by > 1.5 && by < A_PRESS && !pile.nudged) {
        pile.nudged = true;
        return;
      }
      pile.nudged = false;
      const moved = by > 1.5;
      pile.at = at;
      // It hides while the thing under it is on the move, and is back once that rests.
      if (moved || !last) {
        pile.canvas.classList.remove('is-there');
        pile.shown = false;
        return;
      }
      if (pile.shown && pile.w) return;
      if (pile.w !== at.w || pile.h !== at.h) sizePile(pile, at);
      const percentOfPage = 100 / ledgeBox.offsetWidth;
      pile.canvas.style.left = (at.x + pile.inset) * percentOfPage + '%';
      pile.canvas.style.width = pile.along * percentOfPage + '%';
      pile.canvas.style.transform = 'translateY(' + (at.y - pile.up) + 'px)';
      pile.shown = true;
      pile.canvas.classList.add('is-there');
      drawPile(pile);
    }
    LEDGES.forEach(function(ledge) {
      document.querySelectorAll(ledge[0]).forEach(function(el) { place(el, ledge[1]); });
    });
    if (shelf) place(shelf.canvas, 3);
    piles.forEach(function(pile, el) {
      if (seen.has(el)) return;
      pile.canvas.remove();
      piles.delete(el);
    });
  }

  function growPiles(dt) {
    piles.forEach(function(pile) {
      if (!pile.shown) return;
      if (life.edge.grow(pile, dt)) pile.stale = true;
      if (pile.stale) drawPile(pile);
    });
  }

  // Where the thing under a pile is on the screen now, or null while it is away.
  function where(pile) {
    if (!pile.shown || !piles.has(pile.el)) return null;
    const at = pile.at;
    return { pile: pile, x: at.x - window.pageXOffset, y: at.y - window.pageYOffset, w: at.w, h: at.h };
  }

  function ledges() {
    const all = [];
    piles.forEach(function(pile) {
      const at = where(pile);
      if (at) all.push(at);
    });
    return all;
  }

  // Every word and picture on the page, for whoever wants to stand where there is none.
  let taken = { at: -1, boxes: [] };

  function boxes() {
    if (clock - taken.at < 1.5 && taken.at >= 0) return taken.boxes;
    taken = { at: clock, boxes: [] };
    const add = function(r, thing) { if (r.width > 1 && r.height > 1) taken.boxes.push({ at: r, thing: thing }); };
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (words.nextNode()) {
      const word = words.currentNode;
      if (!/\S/.test(word.nodeValue) || /^(SCRIPT|STYLE|OPTION)$/.test(word.parentNode.nodeName)) continue;
      range.selectNodeContents(word);
      Array.from(range.getClientRects()).forEach(function(r) { add(r, false); });
    }
    document.querySelectorAll('img, svg, select').forEach(function(el) { add(el.getBoundingClientRect(), false); });
    document.querySelectorAll('button').forEach(function(el) { add(el.getBoundingClientRect(), true); });
    document.querySelectorAll('.game-tile').forEach(function(el) {
      const tile = el.getBoundingClientRect();
      tile.height += 6;
      add(tile, false);
    });
    return taken.boxes;
  }

  // The widest stretch along the top of something with nothing in the way for `tall`
  // above it: [from, to] on the screen, or null.
  function room(ledge, tall) {
    const top = ledge.y - tall;
    if (top < 26 || ledge.y > view.h - 10) return null;
    const pad = ledge.pile.round * 0.6;
    let gaps = [[ledge.x + pad, ledge.x + ledge.w - pad]];
    boxes().forEach(function(box) {
      const r = box.at;
      if (r.bottom <= top || r.top >= ledge.y - 2) return;
      gaps = gaps.reduce(function(left, gap) {
        if (r.right <= gap[0] || r.left >= gap[1]) return left.concat([gap]);
        return left.concat([[gap[0], r.left], [r.right, gap[1]]].filter(function(g) { return g[1] - g[0] > 10; }));
      }, []);
    });
    gaps.sort(function(a, b) { return b[1] - b[0] - (a[1] - a[0]); });
    return gaps[0] || null;
  }

  function onTap(event) {
    if (still) return;
    if (life.touch) life.touch(event.clientX, event.clientY);
    piles.forEach(function(pile, el) {
      if (!pile.shown || !el.contains(event.target)) return;
      if (shelf && shelf.canvas === el) {
        const edge = where(pile);
        if (Math.abs(event.clientY - edge.y) > 24 || event.clientX < edge.x || event.clientX > edge.x + edge.w) return;
      }
      life.tapped(pile, event.clientX, event.clientY);
    });
  }

  // ---- What is alive ------------------------------------------------------------------------------

  // A tablet that can't keep up gets less of it rather than a slower game.
  const SOME_KEY = 'ariaSeasonAmount';
  const REMEMBERED_FOR_MS = 7 * 24 * 60 * 60 * 1000;
  const LEAST_WORTH_MOVING = 0.4;
  let some = readSome();

  function readSome() {
    try {
      const known = JSON.parse(localStorage.getItem(SOME_KEY));
      return known && known.until > Date.now() ? known.some : 1;
    } catch (_) {
      return 1;
    }
  }

  function rememberSome() {
    try {
      localStorage.setItem(SOME_KEY, JSON.stringify({ some: some, until: Date.now() + REMEMBERED_FOR_MS }));
    } catch (_) {}
  }

  const life = SEASON_LIFE[look.life]({
    view: function() { return view; },
    night: function() { return night; },
    fireColors: fireColors,
    // As much goes on on a phone as on a tablet, for its size.
    many: function() { return Math.min(1.5, view.w * view.h / 900000) * some; },
    hasBack: !!spot.behind || !!document.querySelector('.who-picker'),
    roomy: !!spot.behind,
    sheltered: sheltered,
    still: still,
    skyHeight: skyHeight,
    ledges: ledges,
    where: where,
    room: room,
    picture: picture,
    strip: strip,
    centered: centered
  }, look);

  // ---- The string of lights ------------------------------------------------------------------------

  const strings = [];

  function newString(parent, place) {
    const canvas = layer('lights', parent);
    const string = { canvas: canvas, place: place, bulbs: [] };
    strings.push(string);
    return string;
  }

  function hangString(string) {
    const box = string.place();
    const swag = box.swag || Math.max(120, Math.min(190, box.w / Math.round(box.w / 165)));
    const n = Math.max(1, Math.round(box.w / swag));
    const wide = box.w / n;
    string.tall = box.drop + 26;
    string.w = box.w;
    string.canvas.style.width = box.w + 'px';
    string.canvas.style.height = string.tall + 'px';
    string.ctx = fit(string.canvas, box.w, string.tall, sharpness);
    string.wires = [];
    string.bulbs = [];
    const gap = look.lights.gap || 27;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const drop = box.drop * (0.75 + 0.25 * Math.sin(i * 2.4 + 1));
      const at = function(f) { return { x: (i + f) * wide, y: 3 + 4 * drop * f * (1 - f), lean: (0.5 - f) * -drop / wide * 5 }; };
      string.wires.push(at);
      const many = Math.max(2, Math.round(wide / gap));
      for (let b = 0; b < many; b++) {
        const p = at((b + 0.5) / many);
        string.bulbs.push({ x: p.x, y: p.y, lean: p.lean * 0.4, color: look.lights.colors[k % look.lights.colors.length], beat: k * 2.4 });
        k += 1;
      }
    }
  }

  function drawString(string, t) {
    const c = string.ctx;
    c.clearRect(0, 0, string.w, string.tall);
    c.strokeStyle = look.lights.wire;
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    c.beginPath();
    string.wires.forEach(function(at) {
      for (let f = 0; f <= 12; f++) {
        const p = at(f / 12);
        c[f ? 'lineTo' : 'moveTo'](p.x, p.y);
      }
    });
    c.stroke();
    string.bulbs.forEach(function(b, i) {
      const glow = still ? 0.8 : 0.5 + 0.5 * Math.sin(t * 1.9 + b.beat);
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.lean + (still ? 0 : Math.sin(t * 1.3 + i) * 0.07));
      if (glow > 0.3 && !look.lights.dull) {
        const r = 15;
        const g = c.createRadialGradient(0, 8, 0, 0, 8, r);
        g.addColorStop(0, b.color);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        c.globalAlpha = (glow - 0.3) * 0.75;
        c.fillStyle = g;
        c.fillRect(-r, 8 - r, r * 2, r * 2);
        c.globalAlpha = 1;
      }
      look.lights.bulb(c, b.color, glow > 0.3, i, t);
      c.restore();
    });
  }

  // A hat on the first letter of the home page's title.
  function crownTitle() {
    const title = document.querySelector('.portal-title');
    if (!title || !look.hat || !title.firstChild) return;
    const letter = document.createRange();
    letter.setStart(title.firstChild, 0);
    letter.setEnd(title.firstChild, 1);
    const at = letter.getBoundingClientRect();
    const box = title.getBoundingClientRect();
    const wide = at.width * 1.02;
    const size = wide * 2.2;
    let el = title.querySelector('canvas');
    if (!el) {
      el = document.createElement('canvas');
      el.className = 'season-layer season-crown';
      el.setAttribute('aria-hidden', 'true');
      title.appendChild(el);
    }
    const c = fit(el, size, size, sharpness);
    el.style.width = el.style.height = size + 'px';
    el.style.left = at.left - box.left + at.width * 0.42 - size / 2 + 'px';
    el.style.top = at.top - box.top + at.height * 0.24 - size * 0.7 - wide * (look.hatLift || 0) + 'px';
    c.translate(size / 2, size * 0.7);
    c.rotate(-0.2);
    c.scale(wide, wide);
    look.hat(c);
  }

  // ---- One frame --------------------------------------------------------------------------------------

  let clock = 0;
  let last = 0;
  let scrolledTo = window.scrollY;
  let sinceLook = 0;
  let sinceLights = 0;
  let slow = 0;
  const SETTLES_AFTER_S = 2;

  function clearCaption(c) {
    if (!scene || !scene.caption) return;
    const caption = scene.caption;
    const y = caption.y - window.scrollY;
    if (y + caption.h < 0) return;
    c.save();
    c.translate(caption.x, y);
    c.scale(caption.w * 0.76, caption.h * 0.84);
    const fade = c.createRadialGradient(0, 0, 0.68, 0, 0, 1);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = fade;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  function skyHeight() {
    return scene && scene.sky || view.h * spot.horizon * (spot.floor || 1);
  }

  function lightWindow(c, pane) {
    [-1, 1].forEach(function(side) {
      [-1, 1].forEach(function(row) {
        c.fillRect(pane.x + side * pane.w * 0.28 - pane.w * 0.22, pane.y + row * pane.h * 0.27 - pane.h * 0.22, pane.w * 0.44, pane.h * 0.44);
      });
    });
  }

  function shimmer(c, t) {
    const colors = look.windowColors;
    scene.panes.forEach(function(pane, i) {
      const beat = (still ? 0 : t * (0.55 + i % 3 * 0.07)) + pane.beat * 6 - pane.y / view.h * 4;
      const turn = Math.floor(beat);
      const u = beat - turn;
      const lit = Math.min(1, u * 6) * (1 - 0.6 * u);
      c.fillStyle = colors[Math.abs(turn * 3 + i) % colors.length];
      c.globalAlpha = 0.45 + 0.55 * lit;
      lightWindow(c, pane);
      c.globalAlpha = 0.38 * lit;
      c.fillRect(pane.x - pane.w, pane.y - pane.h, pane.w * 2, pane.h * 2);
    });
    c.globalAlpha = 1;
  }

  function drawAir(t) {
    const c = air.ctx;
    c.clearRect(0, 0, view.w, view.h);
    if (scene) {
      scene.glows.forEach(function(g, i) {
        const beat = g.blink ? Math.sin(t * 2.1 + i * 2.4) : Math.sin(t * 5 + i) * 0.2 + 0.5;
        if (beat < -0.2) return;
        const r = g.r * 2.6;
        const shine = c.createRadialGradient(g.x, g.y, 0, g.x, g.y, r);
        shine.addColorStop(0, g.color);
        shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
        c.globalAlpha = 0.35 + beat * 0.3;
        c.fillStyle = shine;
        c.fillRect(g.x - r, g.y - r, r * 2, r * 2);
      });
      c.globalAlpha = 1;
      if (scene.smoke && !still) {
        for (let i = 0; i < 5; i++) {
          const u = (t * 0.16 + i / 5) % 1;
          SEASON_ART.dot(c, scene.smoke.x + Math.sin(u * 5 + i) * scene.smoke.r * 2 * u + u * scene.smoke.r * 4, scene.smoke.y - u * scene.smoke.r * 15, scene.smoke.r * (0.8 + u * 2.2), 'rgba(255, 255, 255, ' + (0.55 * (1 - u)).toFixed(3) + ')');
        }
      }
    }
    drawFireworks(c, view.w, skyHeight(), t);
    if (scene && scene.panes) shimmer(c, t);
    if (scene && scene.flight) visit(c, view.w, scene.flight.y, scene.flight.size, t);
    else visit(c, view.w, view.h * 0.17, Math.min(view.w, view.h) * (look.visitor ? look.visitor.size : 0) * (spot.visitor || 1), t);
    life.behind(c, t);
    clearCaption(c);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const gone = now - last;
    if (gone < FRAME_MS - 6) return;
    last = now;
    if (window.scrollY !== scrolledTo) {
      scrolledTo = window.scrollY;
      return;
    }
    const dt = Math.min(0.08, gone / 1000);
    clock += dt;
    sinceLook += gone;
    sinceLights += gone;
    if (sinceLook > LOOK_EVERY_MS) {
      sinceLook = 0;
      lookForLedges();
      root.classList.toggle('is-picking', !!document.querySelector('.who-picker:not([hidden])'));
    }
    if (still) return;
    slow = gone > 45 && gone < 400 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 20 && some > LEAST_WORTH_MOVING) {
      some *= 0.6;
      slow = 0;
      rememberSome();
      life.fill();
      if (some < LEAST_WORTH_MOVING) front.ctx.clearRect(0, 0, view.w, view.h);
    }
    if (some < LEAST_WORTH_MOVING && clock > SETTLES_AFTER_S) return;
    growPiles(dt);
    life.step(dt, clock);
    front.ctx.clearRect(0, 0, view.w, view.h);
    life.front(front.ctx, clock);
    clearCaption(front.ctx);
    if (air && (!spot.pickerOnly || root.classList.contains('is-picking'))) drawAir(clock);
    if (sinceLights > 90) {
      sinceLights = 0;
      strings.forEach(function(string) { drawString(string, clock); });
    }
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === view.w && h === view.h) return;
    view = { w: w, h: h };
    taken.at = -1;
    drawScenes();
    [air, front].forEach(function(el) { if (el) el.ctx = fit(el, w, h, 1); });
    strings.forEach(function(string) {
      hangString(string);
      drawString(string, clock);
    });
    life.fill();
    if (still && air) drawAir(0);
    crownTitle();
    piles.forEach(function(pile) { pile.w = 0; });
  }

  function start() {
    root.classList.add('season-on');
    if (look.tint) root.classList.add('season-tint');
    if (table) root.classList.add('season-table');
    setPictures();
    // The page that asks who she is covers the whole game, so it gets the scene too.
    spot.pickerOnly = !spot.behind && !!document.querySelector('.who-picker');
    front = layer('front');
    if (sheltered) front.classList.add('season-sheltered');
    newString(null, function() { return { w: document.documentElement.clientWidth, drop: 22 }; });
    const divider = document.querySelector('.game-divider');
    if (divider) {
      const holder = document.createElement('div');
      holder.className = 'season-divider';
      divider.parentNode.insertBefore(holder, divider);
      newString(holder, function() { return { w: divider.offsetWidth, drop: 16, swag: 120 }; });
    }
    if (spot.behind || spot.pickerOnly) {
      air = layer('air');
      sceneEl = layer('scene');
    }
    if (spot.inside) insideEl = layer('inside', document.querySelector(spot.inside));
    if (panorama) {
      panorama.onload = preview.onload = function() {
        drawScenes();
        if (still) drawAir(0);
      };
    }
    ledgeBox = document.createElement('div');
    ledgeBox.className = 'season-ledges';
    ledgeBox.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ledgeBox);
    resize();
    new ResizeObserver(resize).observe(front);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function() {
      crownTitle();
      if (panorama && page === 'index') drawScenes();
    });
    document.addEventListener('pointerdown', onTap, { capture: true, passive: true });
    const redress = function() {
      night = dark.matches;
      setPictures();
      drawScenes();
      piles.forEach(function(pile) { pile.stale = true; });
    };
    if (dark.addEventListener) dark.addEventListener('change', redress);
    else if (dark.addListener) dark.addListener(redress);
    last = performance.now();
    requestAnimationFrame(frame);
  }

  start();

  // Everything a game may ask for: what its look has, or nothing at all.
  return Object.assign({}, look, {
    on: true,
    key: key,
    confettiPicture: look.confettiPicture ? picture(64, centered(look.confettiPicture)) : null,
    passBy: passBy,
    // Something went right. `all`: as much of it as there is.
    cheer: function(all) { if (life.cheer && !still) life.cheer(all); },
    table: table || null,
    tableColor: tableColor,
    restOn: restOn,
    trim: trim,
    wearing: wearing,
    // The hat for one of the garden's pictures, laid over it by styles/season.css.
    wear: function(el, name) {
      const hat = wearing(name);
      if (hat) el.style.setProperty('--season-hat', 'url(' + hat.toDataURL() + ')');
    },
    // The same for a picture on a card: gives back the picture and its hat together.
    wearOn: function(img, name) {
      const hat = wearing(name);
      if (!hat) return img;
      const both = document.createElement('span');
      both.className = 'season-wearer';
      both.style.setProperty('--season-hat', 'url(' + hat.toDataURL() + ')');
      both.appendChild(img);
      return both;
    }
  });
})();
