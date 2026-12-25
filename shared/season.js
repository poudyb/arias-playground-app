// Dresses the page up for the holiday that shared/season-days.js found, if there
// is one. On an ordinary day SEASON.on is false and nothing here runs.
//
// What it adds never takes a tap and never changes a game: a scene behind the
// page, something falling in front of and behind it, a string of lights along the
// top (behind the buttons there), and a pile that slowly gathers on the top edge
// of every button and card, and tumbles off when she taps it. The games that draw
// their whole page on a canvas ask SEASON for the colors and hats they need.
const SEASON = (function() {
  const root = document.documentElement;
  const key = root.getAttribute('data-season');
  const look = SEASON_LOOKS[key] || null;
  const nothing = function() {};
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Where the scene goes on each page. `behind`: the whole page sits on it. A page
  // whose game covers the screen has none, unless it hands over a box for one.
  // `horizon` is how far down the land starts.
  const PAGES = {
    index: { behind: true, horizon: 0.7, mood: 'dusk', visitor: 1.35 },
    clock: { behind: true, horizon: 0.66, mood: 'night' },
    alphabet: { behind: true, horizon: 0.36, floor: 0.6 },
    numbers: { behind: true, horizon: 0.36, floor: 0.6 },
    spelling: { behind: true, horizon: 0.42, floor: 0.66 },
    // Nothing may stand near her row of stones that she could take for part of it.
    walk: { inside: '.walk-stage', horizon: 0.62, bare: true, cabin: 0.4 },
    maze: {},
    write: {},
    paint: {},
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
    ['.home-btn', 151], ['.mode-btn', 101], ['.who-btn', 101], ['.who-card', 121], ['.session-end-card', 301],
    ['.game-tile', 5], ['.parent-panel', 5],
    ['.grid-btn, .animal-tile, .shape-tile, .color-tile, .match-choice, .memory-card, .clock-face, .clock-option', 20],
    ['.key, .choice, .calc, .dots-board, .paint-box, .paint-wash, .wish-card, .puzzle-btn', 20]
  ];
  const ANY_LEDGE = LEDGES.map(function(ledge) { return ledge[0]; }).join(', ');
  const FRAME_MS = 32;
  const LOOK_EVERY_MS = 260;
  const PILE_STEP = 5;

  if (!look) {
    return { on: false, passBy: nothing, wear: nothing, wearing: nothing, wearOn: function(img) { return img; } };
  }

  // ---- Small pictures other things use ------------------------------------------------

  function picture(size, draw) {
    const el = document.createElement('canvas');
    el.width = el.height = size;
    const c = el.getContext('2d');
    c.scale(size, size);
    draw(c);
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
  let printed = null;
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

  // One small print of the holiday all over a box, for tables and paper.
  function print(c, w, h) {
    const gap = look.patternGap;
    const size = gap * 0.42;
    for (let y = 0, row = 0; y < h + gap; y += gap * 0.8, row++) {
      for (let x = row % 2 ? gap / 2 : 0; x < w + gap; x += gap) {
        c.save();
        c.translate(x, y + gap * 0.3);
        c.scale(size, size);
        look.pattern(c, dark.matches);
        c.restore();
      }
    }
  }

  const table = look.tables && look.tables[page];

  function tableColor() {
    return table[dark.matches ? 1 : 0];
  }

  // The table or the desk a game lies on.
  function cover(c, w, h) {
    c.fillStyle = tableColor();
    c.fillRect(0, 0, w, h);
    if (!printed || printed.w !== w || printed.h !== h || printed.night !== dark.matches) {
      const el = document.createElement('canvas');
      print(fit(el, w, h, sharpness), w, h);
      printed = { el: el, w: w, h: h, night: dark.matches };
    }
    c.drawImage(printed.el, 0, 0, w, h);
  }

  // Goes over the edge the game has just traced, in two colors like a candy cane.
  function trim(c) {
    c.save();
    c.lineWidth = 9;
    c.strokeStyle = look.trim[0];
    c.stroke();
    c.lineWidth = 8;
    c.strokeStyle = look.trim[1];
    c.setLineDash([11, 13]);
    c.stroke();
    c.restore();
  }

  // Whoever passes by, for a game that draws its own sky. `t` is any clock in seconds.
  function passBy(c, w, y, size, t) {
    const v = look.visitor;
    if (!v || still) return;
    const u = ((t - v.first) % v.every) / v.takes;
    if (t < v.first || u > 1) return;
    const side = Math.floor((t - v.first) / v.every) % 2 ? -1 : 1;
    const long = size * v.wide;
    v.draw(c, side > 0 ? -long + (w + long * 2) * u : w + long - (w + long * 2) * u, y + Math.sin(u * Math.PI * 2) * size * 0.35, size, t, side);
  }

  function setPictures() {
    const gap = look.patternGap;
    const tile = document.createElement('canvas');
    tile.width = gap * 2;
    tile.height = Math.round(gap * 1.6 * 2);
    const c = tile.getContext('2d');
    c.scale(2, 2);
    c.translate(gap / 4, 0);
    print(c, gap / 2, gap * 1.6 - gap * 0.8);
    root.style.setProperty('--season-print', 'url(' + tile.toDataURL() + ')');
    root.style.setProperty('--season-print-size', gap + 'px ' + gap * 1.6 + 'px');
    if (table) root.style.setProperty('--season-table', tableColor());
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

  function drawScenes() {
    const mood = night ? 'night' : spot.mood || 'day';
    scene = null;
    if (sceneEl) scene = look.scene(fit(sceneEl, view.w, view.h, sharpness), view.w, view.h, Object.assign({}, spot, { mood: mood }));
    if (insideEl) {
      const box = insideEl.parentNode.getBoundingClientRect();
      look.scene(fit(insideEl, box.width, box.height, sharpness), box.width, box.height, Object.assign({}, spot, { mood: mood }));
    }
  }

  // ---- What falls ---------------------------------------------------------------------------

  const fall = look.fall;
  const sprite = picture(48, centered(fall.sprite || nothing));
  let flakes = [];
  let some = 1;
  let wind = 0;

  function newFlake(isFront, anywhere) {
    const p = { front: isFront, x: Math.random() * view.w, y: anywhere ? Math.random() * view.h : -14, vy: fall.speed[0] + Math.random() * (fall.speed[1] - fall.speed[0]), wave: Math.random() * 6.3, pace: 0.5 + Math.random(), vx: 0, life: 0 };
    fall.make(p, Math.random);
    if (!isFront) {
      p.r *= 0.8;
      p.vy *= 0.72;
    }
    return p;
  }

  function fillSky() {
    flakes = [];
    // As much falls on a phone as on a tablet, for its size.
    const share = Math.min(1.5, view.w * view.h / 900000) * some;
    for (let i = 0; i < fall.front * share; i++) flakes.push(newFlake(true, true));
    if (air) for (let i = 0; i < fall.behind * share; i++) flakes.push(newFlake(false, true));
  }

  function stepFlakes(dt, t) {
    wind = Math.sin(t * 0.13) * 9 + Math.sin(t * 0.41 + 2) * 5;
    flakes = flakes.filter(function(p) {
      p.wave += dt * p.pace * 1.7;
      p.turn += (p.spin || 0) * dt;
      p.x += (wind * (p.front ? 1.2 : 0.7) + Math.sin(p.wave) * fall.sway + p.vx) * dt;
      p.vx *= 1 - Math.min(1, dt * 2);
      if (p.puff) {
        p.vy += 260 * dt;
        p.life += dt;
      }
      const from = p.y;
      p.y += p.vy * dt;
      if (p.x < -20) p.x += view.w + 40;
      if (p.x > view.w + 20) p.x -= view.w + 40;
      if (p.front && !p.puff && landOn(p, from)) p.y = view.h + 99;
      if (p.y < view.h + 16 && !(p.life > 0.9)) return true;
      if (p.puff) return false;
      p.x = Math.random() * view.w;
      p.y = -14 - Math.random() * 20;
      return true;
    });
  }

  // ---- What piles up ---------------------------------------------------------------------------

  const piles = new Map();
  let ledgeBox = null;

  function inPageAt(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + window.pageXOffset, y: r.top + window.pageYOffset, w: r.width, h: r.height, top: r.top, left: r.left };
  }

  function newPile(el, z) {
    const canvas = document.createElement('canvas');
    canvas.className = 'season-pile';
    canvas.style.zIndex = z;
    ledgeBox.appendChild(canvas);
    return { el: el, z: z, canvas: canvas, at: null, heap: [], full: still ? 1 : 0.4 + Math.random() * 0.2, shown: false, stale: true, seed: Math.random() * 60 };
  }

  function sizePile(pile, at) {
    const style = window.getComputedStyle(pile.el);
    const w = at.w;
    pile.round = Math.min(parseFloat(style.borderTopLeftRadius) || 0, at.h / 2, w / 2);
    if (/%/.test(style.borderTopLeftRadius)) pile.round = Math.min(at.h, w) / 2;
    pile.deep = Math.max(4, Math.min(19, at.h * 0.13, w * 0.12)) * look.pile.deep;
    pile.inset = pile.round * 0.3;
    const n = Math.max(4, Math.ceil((w - pile.inset * 2) / PILE_STEP) + 1);
    if (pile.heap.length !== n) {
      pile.heap = [];
      for (let i = 0; i < n; i++) pile.heap.push(pile.full * (0.75 + 0.25 * Math.sin(i * 0.7 + pile.seed)));
    }
    pile.step = (w - pile.inset * 2) / (n - 1);
    pile.up = Math.ceil(pile.deep) + 3;
    pile.down = Math.ceil(pile.round * 0.5 + pile.deep * 0.75) + 4;
    pile.ctx = fit(pile.canvas, w - pile.inset * 2, pile.up + pile.down, sharpness);
    pile.canvas.style.width = w - pile.inset * 2 + 'px';
    pile.canvas.style.height = pile.up + pile.down + 'px';
    pile.w = w;
    pile.h = at.h;
    pile.stale = true;
  }

  function drawPile(pile) {
    const c = pile.ctx;
    const n = pile.heap.length;
    const r = pile.round;
    const tops = [];
    const lows = [];
    for (let i = 0; i < n; i++) {
      // How far the rounded corner has dropped away here.
      const in1 = Math.min(i, n - 1 - i) * pile.step;
      const x = in1 + pile.inset;
      const arc = x < r ? r - Math.sqrt(Math.max(0, r * r - (r - x) * (r - x))) : 0;
      const end = Math.min(1, in1 / (pile.deep * 1.3));
      const taper = Math.sqrt(1 - (1 - end) * (1 - end));
      const soft = (pile.heap[Math.max(0, i - 1)] + pile.heap[i] * 2 + pile.heap[Math.min(n - 1, i + 1)]) / 4;
      tops.push(pile.up + arc - soft * pile.deep * taper);
      const drip = 0.5 + 0.5 * Math.sin(i * PILE_STEP * 0.13 + pile.seed) * Math.sin(i * PILE_STEP * 0.057 + pile.seed * 2);
      lows.push(pile.up + arc + 1 + (0.8 + drip * 1.6) * soft * pile.deep * 0.4 * taper);
    }
    c.clearRect(0, 0, pile.w, pile.up + pile.down);
    look.pile.draw(c, tops, lows, pile.step, night, pile.seed);
    pile.stale = false;
  }

  function isThere(el, at) {
    if (at.w < 26 || at.h < 18 || !at.w) return false;
    const style = window.getComputedStyle(el);
    return style.visibility !== 'hidden' && style.opacity > 0.35;
  }

  function lookForLedges() {
    const seen = new Set();
    LEDGES.forEach(function(ledge) {
      document.querySelectorAll(ledge[0]).forEach(function(el) {
        const at = inPageAt(el);
        // A clock on a card: the snow is on the card.
        if (el.parentNode.closest(ANY_LEDGE) || !isThere(el, at)) return;
        seen.add(el);
        let pile = piles.get(el);
        if (!pile) {
          pile = newPile(el, ledge[1]);
          piles.set(el, pile);
        }
        const last = pile.at;
        const moved = last && (Math.abs(last.x - at.x) > 1.5 || Math.abs(last.y - at.y) > 1.5 || Math.abs(last.w - at.w) > 1.5);
        pile.at = at;
        // It hides while the thing under it is on the move, and is back once that rests.
        if (moved || !last) {
          pile.canvas.classList.remove('is-there');
          pile.shown = false;
          return;
        }
        if (pile.shown) return;
        if (pile.w !== at.w || pile.h !== at.h) sizePile(pile, at);
        pile.canvas.style.transform = 'translate(' + (at.x + pile.inset) + 'px, ' + (at.y - pile.up) + 'px)';
        pile.shown = true;
        pile.canvas.classList.add('is-there');
        drawPile(pile);
      });
    });
    piles.forEach(function(pile, el) {
      if (seen.has(el)) return;
      pile.canvas.remove();
      piles.delete(el);
    });
  }

  function addTo(pile, i, much) {
    [[0, 1], [-1, 0.6], [1, 0.6], [-2, 0.25], [2, 0.25]].forEach(function(p) {
      const at = i + p[0];
      if (at >= 0 && at < pile.heap.length) pile.heap[at] = Math.min(1.12, pile.heap[at] + much * p[1] * (1.2 - pile.heap[at]));
    });
    pile.stale = true;
  }

  function landOn(p, from) {
    const x = p.x + window.pageXOffset;
    const was = from + window.pageYOffset;
    const now = p.y + window.pageYOffset;
    let landed = false;
    piles.forEach(function(pile) {
      if (landed || !pile.shown) return;
      const at = pile.at;
      if (x < at.x + pile.inset || x > at.x + at.w - pile.inset) return;
      const top = at.y - 2;
      if (was > top || now < top) return;
      addTo(pile, Math.round((x - at.x - pile.inset) / pile.step), 0.3 + p.r * 0.03);
      landed = true;
    });
    return landed;
  }

  function growPiles(dt) {
    piles.forEach(function(pile) {
      if (!pile.shown) return;
      if (Math.random() < dt * 1.5) addTo(pile, Math.floor(Math.random() * pile.heap.length), 0.2);
      if (pile.stale) drawPile(pile);
    });
  }

  // Off it all comes when she taps the thing it is lying on.
  function tumble(pile) {
    const at = inPageAt(pile.el);
    const many = Math.min(16, Math.round(at.w / 12));
    pile.heap = pile.heap.map(function() { return 0.06 + Math.random() * 0.08; });
    pile.stale = true;
    if (still) return;
    for (let i = 0; i < many; i++) {
      const p = newFlake(true, true);
      p.x = at.left + at.w * (i + Math.random()) / many;
      p.y = at.top - 2;
      p.vy = -40 - Math.random() * 70;
      p.vx = (Math.random() - 0.5) * 220;
      p.puff = true;
      p.r = Math.min(p.r, 4.4);
      flakes.push(p);
    }
  }

  function onTap(event) {
    piles.forEach(function(pile, el) {
      if (pile.shown && el.contains(event.target)) tumble(pile);
    });
  }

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
    const gap = 27;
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
    el.style.top = at.top - box.top + at.height * 0.24 - size * 0.7 + 'px';
    c.translate(size / 2, size * 0.7);
    c.rotate(-0.2);
    c.scale(wide, wide);
    look.hat(c);
  }

  // ---- One frame --------------------------------------------------------------------------------------

  let clock = 0;
  let last = 0;
  let sinceLook = 0;
  let sinceLights = 0;
  let slow = 0;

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
    passBy(c, view.w, view.h * 0.17, Math.min(view.w, view.h) * look.visitor.size * (spot.visitor || 1), t);
    fall.draw(c, flakes.filter(function(p) { return !p.front; }), sprite, false, night);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const gone = now - last;
    if (gone < FRAME_MS - 6) return;
    last = now;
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
    // A tablet that can't keep up gets less snow rather than a slower game.
    slow = gone > 60 && gone < 400 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 25 && some > 0.3) {
      some *= 0.6;
      slow = 0;
      fillSky();
    }
    growPiles(dt);
    stepFlakes(dt, clock);
    front.ctx.clearRect(0, 0, view.w, view.h);
    fall.draw(front.ctx, flakes.filter(function(p) { return p.front; }), sprite, true, night);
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
    drawScenes();
    [air, front].forEach(function(el) { if (el) el.ctx = fit(el, w, h, 1); });
    strings.forEach(function(string) {
      hangString(string);
      drawString(string, clock);
    });
    fillSky();
    crownTitle();
    piles.forEach(function(pile) { pile.w = 0; });
  }

  function start() {
    root.classList.add('season-on');
    if (table) root.classList.add('season-table');
    setPictures();
    // The page that asks who she is covers the whole game, so it gets the scene too.
    spot.pickerOnly = !spot.behind && !!document.querySelector('.who-picker');
    front = layer('front');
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
    ledgeBox = document.createElement('div');
    ledgeBox.className = 'season-ledges';
    ledgeBox.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ledgeBox);
    resize();
    if (still) {
      if (air) drawAir(0);
      strings.forEach(function(string) { drawString(string, 0); });
    }
    window.addEventListener('resize', resize);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(crownTitle);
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
    confettiPicture: look.confettiPicture ? 'url(' + picture(64, centered(look.confettiPicture)).toDataURL() + ')' : null,
    passBy: passBy,
    table: table || null,
    tableColor: tableColor,
    cover: cover,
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
