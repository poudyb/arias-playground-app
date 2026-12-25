// BLUE_FIFTEEN_DAY (shared/season-days.js): the one day that changes how the games
// play, not only how they look. Every game asks for what it needs here, and on any
// other day all of it is nothing.
//
// Wherever she is, each right answer puts one more ball on a pyramid of fifteen:
// 5 + 4 + 3 + 2 + 1. The fifteenth goes on top and sets everything off.
const BLUE_FIFTEEN = (function() {
  const nothing = function() {};
  const on = SEASON.on && SEASON.key === BLUE_FIFTEEN_DAY.key;
  if (!on) return { on: false, goodOne: nothing, met: nothing, finale: nothing, blueFifteenth: nothing, weigh: function() { return 1; } };

  const A = SEASON_ART;
  const KEEP_KEY = 'ariaFifteenBalls';
  const BLUES = ['#1565e0', '#2f8bff', '#0f4fb8', '#4aa3ff', '#2374f0', '#0b3f99', '#3d7bff', '#1b8fe6'];
  const ALL = 15;
  const RISE = 0.25;
  const FALL = 0.42;
  const REST = 1.1;
  const PARTY = 4.6;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Where each ball lies, in balls from the middle and up from the ground.
  const PLACES = [];
  [5, 4, 3, 2, 1].forEach(function(many, row) {
    for (let i = 0; i < many; i++) PLACES.push([i - (many - 1) / 2, 0.5 + row * 0.87]);
  });

  let canvas = null;
  let c = null;
  let view = { w: 0, h: 0 };
  let running = false;
  let last = 0;
  let lastGood = -1000;
  let pile = { held: kept(), owed: 0, up: 0, fall: -1, rest: 0, full: 0 };
  let party = null;

  function kept() {
    try { return Math.max(0, Math.min(ALL - 1, Math.floor(Number(sessionStorage.getItem(KEEP_KEY)) || 0))); } catch (_) { return 0; }
  }

  function color(n) {
    return n === ALL ? '#0a5cff' : BLUES[n % BLUES.length];
  }

  // The page's own sounds: those are already allowed to play.
  function play(sound, step) {
    if (typeof audio !== 'undefined' && audio[sound]) audio[sound](step);
  }

  function numbered(x, y, r, n) {
    A.ball(c, x, y, r, color(n));
    if (n === ALL) {
      c.strokeStyle = '#ffd54f';
      c.lineWidth = r * 0.16;
      c.beginPath();
      c.arc(x, y, r * 0.98, 0, A.TAU);
      c.stroke();
    }
    A.count(c, n, x, y + r * 0.05, r * 1.1, '#ffffff');
  }

  // ---- The pyramid ---------------------------------------------------------------------

  function layout() {
    const r = Math.min(view.w, view.h) * 0.027;
    return { r: r, x: r * 6.6, ground: view.h - r * 1.1 + (1 - pile.up) * r * 13 };
  }

  function placeOf(at, n) {
    const p = PLACES[n - 1];
    return { x: at.x + p[0] * at.r * 2, y: at.ground - p[1] * at.r * 2 };
  }

  function drawPile() {
    const at = layout();
    c.globalAlpha = 0.94;
    A.box(c, at.x - at.r * 6, at.ground - at.r * 10.6, at.r * 12, at.r * 13, at.r * 1.6, '#e3f1ff');
    c.globalAlpha = 1;
    for (let n = 1; n <= ALL; n++) {
      const p = placeOf(at, n);
      if (n <= pile.held) {
        numbered(p.x, p.y, at.r * 0.96, n);
      } else {
        // A place that is still free, so she can see how many are to come.
        c.strokeStyle = 'rgba(21, 101, 224, 0.4)';
        c.lineWidth = 1.6;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.arc(p.x, p.y, at.r * 0.8, 0, A.TAU);
        c.stroke();
        c.setLineDash([]);
      }
    }
    if (pile.fall >= 0) {
      const p = placeOf(at, pile.held + 1);
      const u = Math.min(1, pile.fall / FALL);
      numbered(p.x, p.y - at.r * 13 * (1 - u * u), at.r * 0.96, pile.held + 1);
    }
  }

  function stepPile(dt) {
    if (pile.full > 0) {
      pile.full -= dt;
      if (pile.full <= 0) {
        const at = layout();
        const from = PLACES.map(function(_, i) { return placeOf(at, i + 1); });
        pile.held = 0;
        pile.up = 0;
        pile.full = 0;
        pile.rest = 0;
        startParty(from);
        speakText('Fifteen!', { rate: 0.85, queue: true });
      }
      return;
    }
    if (pile.owed > 0) {
      pile.up = Math.min(1, pile.up + dt / RISE);
      if (pile.up < 1) return;
      pile.fall = pile.fall < 0 ? 0 : pile.fall + dt;
      if (pile.fall < FALL) return;
      pile.fall = -1;
      pile.owed -= 1;
      pile.held += 1;
      pile.rest = REST;
      play('playPluck', pile.held - 1);
      if (pile.held === ALL) pile.full = 0.5;
      return;
    }
    pile.rest -= dt;
    if (pile.rest <= 0) pile.up = Math.max(0, pile.up - dt / RISE);
  }

  // ---- All fifteen -----------------------------------------------------------------------

  // `from`: where each of the fifteen balls sets out.
  function startParty(from) {
    const r = Math.min(view.w, view.h) * 0.042;
    party = {
      age: 0,
      balls: from.map(function(p, i) {
        const a = -Math.PI * (0.12 + 0.76 * Math.random());
        const v = Math.sqrt(view.h) * (28 + Math.random() * 18);
        return { x: p.x, y: p.y, vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v, r: i === ALL - 1 ? r * 1.35 : r, n: i + 1 };
      })
    };
    play('playFanfare');
    SEASON.cheer(true);
  }

  function stepParty(dt) {
    party.age += dt;
    if (still) return;
    party.balls.forEach(function(b) {
      b.vy += view.h * 1.5 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if ((b.x < b.r && b.vx < 0) || (b.x > view.w - b.r && b.vx > 0)) b.vx *= -0.8;
      // The floor gives way at the end, and they are gone.
      if (b.y > view.h - b.r && b.vy > 0 && party.age < PARTY - 1.2) {
        b.y = view.h - b.r;
        b.vy *= -0.74;
      }
    });
  }

  function drawParty() {
    const t = party.age;
    const size = Math.min(view.w, view.h) * 0.46;
    const grow = Math.min(1, t / 0.45);
    const shown = still ? 1 : (1 + 2.7 * Math.pow(grow - 1, 3) + 1.7 * Math.pow(grow - 1, 2)) * Math.max(0, Math.min(1, (2.9 - t) / 0.3));
    if (!still) {
      const ring = Math.min(1, t / 0.8);
      c.strokeStyle = 'rgba(47, 139, 255, ' + (1 - ring).toFixed(3) + ')';
      c.lineWidth = size * 0.12 * (1 - ring) + 0.1;
      c.beginPath();
      c.arc(view.w / 2, view.h * 0.42, size * (0.3 + ring * 1.4), 0, A.TAU);
      c.stroke();
    }
    party.balls.forEach(function(b) { if (!still) numbered(b.x, b.y, b.r, b.n); });
    if (shown > 0.01) {
      c.save();
      c.translate(view.w / 2, view.h * 0.42);
      c.rotate(still ? 0 : Math.sin(t * 7) * 0.05);
      c.scale(shown, shown);
      A.fifteen(c, 0, 0, size, '#1565ff', '#ffffff');
      c.restore();
    }
  }

  // ---- Running it ----------------------------------------------------------------------------

  function fit() {
    view = { w: window.innerWidth, h: window.innerHeight };
    canvas.width = view.w;
    canvas.height = view.h;
  }

  function wake() {
    if (running) return;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'season-layer blue-fifteen';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      c = canvas.getContext('2d');
    }
    fit();
    canvas.hidden = false;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    if (view.w !== window.innerWidth || view.h !== window.innerHeight) fit();
    // One at a time: a ball that comes during the party waits for the end of it.
    if (party) {
      stepParty(dt);
      if (party.age > PARTY) party = null;
    } else {
      stepPile(dt);
    }
    c.clearRect(0, 0, view.w, view.h);
    if (party) drawParty();
    else if (pile.up > 0) drawPile();
    if (party || pile.owed || pile.full || pile.up > 0) {
      requestAnimationFrame(frame);
      return;
    }
    running = false;
    canvas.hidden = true;
  }

  function goodOne() {
    const now = performance.now();
    // Some games throw confetti twice for one answer.
    if (now - lastGood < 400) return;
    lastGood = now;
    pile.owed += 1;
    try { sessionStorage.setItem(KEEP_KEY, String((pile.held + pile.owed) % ALL)); } catch (_) {}
    SEASON.cheer(false);
    wake();
  }

  // Sets off the whole thing now, out of the middle of `el` if there is one.
  function finale(el) {
    if (party && party.age < PARTY - 1.5) return;
    wake();
    const at = el ? el.getBoundingClientRect() : null;
    const from = at ? { x: at.left + at.width / 2, y: at.top + at.height / 2 } : { x: view.w / 2, y: view.h * 0.42 };
    startParty(PLACES.map(function() { return from; }));
  }

  return {
    on: true,
    blues: BLUES,
    goodOne: goodOne,
    finale: finale,
    // A blue ball with 15 on it, for a card.
    picture: function() {
      const el = document.createElement('canvas');
      el.width = el.height = 300;
      const on = el.getContext('2d');
      A.ball(on, 150, 150, 138, '#1565ff');
      A.fifteen(on, 150, 154, 138, '#ffffff');
      return el.toDataURL();
    },
    // She tapped or found something with this name.
    met: function(key) {
      if (key === '15') finale();
      else if (/^blue/.test(key)) SEASON.cheer(false);
    },
    // How much more often it should come up than on another day.
    weigh: function(key) {
      if (/^(15$|blue)/.test(key)) return 6;
      return /^[BLUE]$/.test(key) ? 3 : 1;
    },
    // Has the app count as she does: skipping about so that a blue one is fifteenth.
    // `items` are the ones still to count, and `next` the number the first will get.
    blueFifteenth: function(items, next, isBlue) {
      const at = ALL - next;
      if (at < 0 || at >= items.length || isBlue(items[at])) return;
      const blue = items.findIndex(isBlue);
      if (blue < 0) return;
      const moved = items[at];
      items[at] = items[blue];
      items[blue] = moved;
    }
  };
})();
