// What is alive on the page in each season: what moves in the air, what grows along
// the top of things, who comes out from behind them, and what all of it does when she
// taps. A look (shared/season-looks.js, shared/season-holidays.js) names one of these
// as its `life`. Each season has its own, so that no two are the same thing in other
// colors. shared/season.js runs it: it makes one with `kit`, then calls
//   fill()            the page has a new size
//   step(dt, t)       a moment has gone by
//   behind(c, t)      draw behind the page (only pages that have a scene)
//   front(c, t)       draw in front of it
//   tapped(pile)      she tapped the thing that `pile` lies along
//   touch(x, y)       she touched the page there
//   edge              what lies along the top of things: `deep`, how far `up` and
//                     `down` it reaches in units of its depth, `draw(c, pile, night)`,
//                     and `grow(pile, dt)`, which says whether to draw it again
const SEASON_LIFE = (function() {
  const A = SEASON_ART;
  const TAU = A.TAU;

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function between(a, b) {
    return a + Math.random() * (b - a);
  }

  function smooth(u) {
    const v = Math.max(0, Math.min(1, u));
    return v * v * (3 - 2 * v);
  }

  // Comes up a little too big and settles.
  function pop(u) {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    return 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2);
  }

  // Grows in over some seconds, a few steps a second so it isn't redrawn all the time.
  function growing(seconds) {
    return function(pile, dt) {
      if (pile.grown >= 1) return false;
      const was = Math.floor(pile.grown * seconds * 9);
      pile.grown = Math.min(1, pile.grown + dt / seconds);
      return Math.floor(pile.grown * seconds * 9) !== was || pile.grown === 1;
    };
  }

  // Places along an edge, `gap` apart and never quite even. Each comes in its turn.
  function spots(pile, gap, draw, fromEnds) {
    const rand = A.dice(Math.floor(pile.seed * 97) + 7);
    const many = Math.max(1, Math.round(pile.along / gap));
    for (let i = 0; i < many; i++) {
      const x = pile.along * (i + 0.5 + (rand() - 0.5) * 0.5) / many;
      const turn = fromEnds ? Math.min(x, pile.along - x) / (pile.along * 0.7) + rand() * 0.05 : rand() / 1.3;
      const seed = Math.floor(rand() * 1e6);
      if (turn < pile.grown) draw(x, pile.arc(x), pop((pile.grown - turn) / 0.23), A.dice(seed), i);
    }
  }

  function flowerSeat(kit) {
    const available = kit.ledges().filter(function(at) {
      return at.y > 50 && at.y < kit.view().h && at.pile.blooms.length;
    });
    if (!available.length) return null;
    const at = pick(available);
    const bloom = pick(at.pile.blooms);
    return { pile: at.pile, bloom: bloom, x: at.x + bloom.x, y: at.y + bloom.y };
  }

  function scatterPetals(kit, pile, x, flying, draw) {
    const at = kit.where(pile);
    pile.blooms.forEach(function(bloom) {
      const offset = at.x + bloom.x - x;
      if (Math.abs(offset) > 120) return;
      for (let i = 0; i < 3; i++) {
        flying.add({ x: at.x + bloom.x, y: at.y + bloom.y, vx: offset * 0.6 + between(-55, 55), vy: between(-130, -40), r: between(3, 6), color: bloom.color, life: 1.5, pull: 150, drag: 1.6, draw: draw });
      }
    });
    pile.grown = 0.1;
    pile.stale = true;
  }

  function rim(ledge, x) {
    return ledge.y + ledge.pile.arc(x - ledge.x - ledge.pile.inset);
  }

  // Someone who comes up from behind a card, goes along the top of it or only looks
  // about, and goes back down. They keep to edges with nothing to read just above.
  function walker(kit, o) {
    let who = null;
    let wait = between(1.5, 4);

    function come() {
      const free = [];
      kit.ledges().forEach(function(ledge) {
        const tall = Math.min((ledge.y - 42) / 1.4, Math.max(o.tall[0], Math.min(o.tall[1], ledge.h * 0.34)));
        if (tall < 23 || ledge.w < tall * 1.6) return;
        const room = kit.room(ledge, Math.max(44, tall * 1.12));
        if (room && room[1] - room[0] > tall * (o.stay ? 1 : 2.6)) free.push({ pile: ledge.pile, tall: tall, room: [room[0] - ledge.x, room[1] - ledge.x] });
      });
      if (!free.length) return;
      who = pick(free);
      who.side = Math.random() < 0.5 ? 1 : -1;
      who.age = 0;
      const pad = Math.min((who.room[1] - who.room[0]) / 2, Math.max(35, who.tall * 0.5));
      const walk = o.stay ? 0 : Math.min(who.tall * 8, who.room[1] - who.room[0] - pad * 2);
      let left = between(who.room[0] + pad, who.room[1] - pad - walk);
      if (o.stay && who.pile.rings) {
        const gap = who.pile.w / who.pile.rings;
        left = Math.round(left / gap) * gap;
      }
      who.from = who.side > 0 ? left : left + walk;
      who.to = who.side > 0 ? left + walk : left;
      who.last = 0.45 + (o.stay || walk / (o.speed * who.tall)) + 0.4;
      who.along = 0;
      if (o.came) o.came(who);
    }

    return {
      step: function(dt) {
        if (!who) {
          wait -= dt;
          if (wait < 0) {
            wait = between(o.every[0], o.every[1]);
            come();
          }
          return;
        }
        who.age += dt;
        who.along = o.stay ? 0 : smooth((who.age - 0.45) / Math.max(0.1, who.last - 0.85)) * 0.4 + 0.6 * Math.max(0, Math.min(1, (who.age - 0.45) / Math.max(0.1, who.last - 0.85)));
        const at = kit.where(who.pile);
        if (!at || who.age > who.last) {
          who = null;
          return;
        }
        if (o.going) o.going(who, at, dt);
      },
      draw: function(c, t) {
        const at = who && kit.where(who.pile);
        if (!at) return;
        const up = Math.min(pop(who.age / 0.45), smooth((who.last - who.age) / 0.35));
        const x = at.x + who.from + (who.to - who.from) * who.along;
        c.save();
        c.beginPath();
        c.rect(0, 0, kit.view().w, at.y + 1);
        c.clip();
        c.translate(x, at.y + who.tall * 1.15 * (1 - up));
        o.draw(c, who.tall, t, who);
        c.restore();
      },
      // Down they go when she taps what they are standing on.
      shoo: function(pile) {
        if (who && who.pile === pile) who.last = Math.min(who.last, who.age + 0.35);
      }
    };
  }

  // Little things that fly apart and are gone: sparks, petals, bits of a popped heart.
  function bits(kit) {
    let all = [];
    return {
      add: function(p) { if (all.length < 260) all.push(Object.assign({ age: 0, life: 1, vx: 0, vy: 0, pull: 200, drag: 0.6, turn: Math.random() * 6, spin: between(-4, 4) }, p)); },
      step: function(dt) {
        const ledges = all.length ? kit.ledges() : [];
        all = all.filter(function(p) {
          p.age += dt;
          p.vy += p.pull * dt;
          p.vx *= 1 - Math.min(1, p.drag * dt);
          p.vy *= 1 - Math.min(1, p.drag * dt);
          p.wasX = p.x;
          p.wasY = p.y;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.turn += p.spin * dt;
          if (p.bounce && p.vy > 0) {
            ledges.forEach(function(ledge) {
              if (p.x > ledge.x && p.x < ledge.x + ledge.w && p.wasY <= ledge.y && p.y > ledge.y) {
                p.y = ledge.y;
                p.vy *= -p.bounce;
              }
            });
          }
          return p.age < p.life && p.y < kit.view().h + 30;
        });
      },
      draw: function(c) {
        all.forEach(function(p) {
          c.globalAlpha = Math.min(1, (1 - p.age / p.life) * 1.8);
          p.draw(c, p);
        });
        c.globalAlpha = 1;
      }
    };
  }

  function spark(c, p) {
    c.strokeStyle = p.color;
    c.lineWidth = p.r;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
    c.lineTo(p.x, p.y);
    c.stroke();
  }

  // ---- Christmas: snow. Thanksgiving: leaves, with gusts of wind ---------------------------

  // What falls lands on things and piles up there. With `fall.gusts` the wind gets up
  // now and then, blows it all sideways, and takes what lay on things with it.
  function drift(kit, look) {
    const fall = look.fall;
    const sprite = kit.strip(48, fall.kinds);
    let flakes = [];
    let wind = 0;
    let force = 0;
    let gust = { wait: between(3, 5), age: 0, side: Math.random() < 0.5 ? 1 : -1, brought: 0 };

    function newFlake(isFront, anywhere) {
      const view = kit.view();
      const p = { front: isFront, x: Math.random() * view.w, y: anywhere ? Math.random() * view.h : -14, vy: between(fall.speed[0], fall.speed[1]), wave: Math.random() * 6.3, pace: 0.5 + Math.random(), vx: 0, life: 0 };
      fall.make(p, Math.random);
      if (!isFront) {
        p.r *= 0.8;
        p.vy *= 0.72;
      }
      return p;
    }

    function fill() {
      flakes = [];
      for (let i = 0; i < fall.front * kit.many(); i++) flakes.push(newFlake(true, true));
      if (kit.hasBack) for (let i = 0; i < fall.behind * kit.many(); i++) flakes.push(newFlake(false, true));
    }

    function addTo(pile, i, much) {
      [[0, 1], [-1, 0.6], [1, 0.6], [-2, 0.25], [2, 0.25]].forEach(function(p) {
        const at = i + p[0];
        if (at >= 0 && at < pile.heap.length) pile.heap[at] = Math.max(0.06, Math.min(1.12, pile.heap[at] + much * p[1] * (1.2 - pile.heap[at])));
      });
      pile.stale = true;
    }

    function landOn(p, from, ledges) {
      return ledges.some(function(ledge) {
        const pile = ledge.pile;
        const x = p.x - ledge.x - pile.inset;
        if (x < 0 || x > pile.along) return false;
        const i = Math.round(x / pile.step);
        const top = ledge.y + pile.tops[i] - p.r * 0.35;
        if (from > top || p.y < top) return false;
        if (!look.snow) {
          addTo(pile, i, 0.3 + p.r * 0.03);
          return true;
        }
        if (Math.random() < 0.32) return false;
        const reach = Math.ceil((p.r * 2 + 10) / pile.step);
        for (let j = Math.max(0, i - reach); j <= Math.min(pile.heap.length - 1, i + reach); j++) {
          const weight = 0.5 + 0.5 * Math.cos(Math.PI * (j - i) / reach);
          pile.heap[j] += weight * (0.12 + p.r * 0.026) * (1 - pile.heap[j]);
        }
        pile.stale = true;
        return true;
      });
    }

    // One of them, off the top of something and into the air.
    function lift(ledge, share) {
      const p = newFlake(true, true);
      p.x = ledge.x + ledge.w * share;
      p.y = ledge.y + ledge.pile.tops[Math.round(share * (ledge.pile.heap.length - 1))];
      p.puff = true;
      p.r = Math.min(p.r, 8);
      if (look.snow) p.r *= between(0.43, 0.96);
      flakes.push(p);
      return p;
    }

    function blow(dt, ledges) {
      gust.age += dt;
      const long = 3.4;
      if (gust.age < gust.wait) return;
      const u = (gust.age - gust.wait) / long;
      if (u >= 1) {
        gust = { wait: between(6, 9), age: 0, side: Math.random() < 0.6 ? gust.side : -gust.side, brought: 0 };
        force = 0;
        return;
      }
      force = Math.sin(Math.PI * Math.min(1, u * 1.15)) * (0.86 + 0.14 * Math.sin(u * 21));
      if (force < 0) force = 0;
      // It brings its own along, tumbling over and over.
      const view = kit.view();
      while (gust.brought < u * 34 * kit.many()) {
        gust.brought += 1;
        const p = newFlake(true, true);
        p.x = gust.side > 0 ? -16 : view.w + 16;
        p.y = view.h * (Math.random() * 0.95);
        p.vx = gust.side * between(150, 330);
        p.blown = true;
        flakes.push(p);
      }
      ledges.forEach(function(ledge) {
        if (ledge.y < 0 || ledge.y > view.h || Math.random() >= dt * force * ledge.w / 24) return;
        const heap = ledge.pile.heap;
        const share = Math.random();
        const index = Math.round(share * (heap.length - 1));
        if (heap[index] < 0.2) return;
        const p = lift(ledge, share);
        p.puff = false;
        p.blown = true;
        p.vx = gust.side * between(90, 240);
        p.vy = between(-70, 10);
        addTo(ledge.pile, index, -0.75);
      });
    }

    return {
      fill: fill,
      step: function(dt, t) {
        const ledges = kit.ledges();
        if (fall.gusts) blow(dt, ledges);
        const view = kit.view();
        wind = Math.sin(t * 0.13) * 9 + Math.sin(t * 0.41 + 2) * 5 + force * gust.side * 330;
        flakes = flakes.filter(function(p) {
          p.wave += dt * p.pace * (1.7 + force * 4);
          p.turn += (p.spin || 0) * dt * (1 + force * 5);
          p.x += (wind * (p.front ? 1.2 : 0.7) * (force ? p.pace : 1) + Math.sin(p.wave) * fall.sway + p.vx) * dt;
          p.vx *= 1 - Math.min(1, dt * (p.blown ? 0.4 : 2));
          if (p.puff) {
            p.vy += 260 * dt;
            p.life += dt;
          }
          const from = p.y;
          p.y += (p.vy * (1 - force * 0.7) + Math.cos(p.wave * 1.6) * force * 150) * dt;
          if (p.blown) return p.x > -40 && p.x < view.w + 40 && p.y < view.h + 16;
          if (p.x < -20) p.x += view.w + 40;
          if (p.x > view.w + 20) p.x -= view.w + 40;
          if (!p.puff && landOn(p, from, ledges)) p.y = view.h + 99;
          if (p.y < view.h + 16 && !(p.life > 0.9)) return true;
          if (p.puff) return false;
          p.x = Math.random() * view.w;
          p.y = -14 - Math.random() * 20;
          return true;
        });
      },
      behind: function(c) { fall.draw(c, flakes.filter(function(p) { return !p.front; }), sprite, false, kit.night()); },
      front: function(c) { fall.draw(c, flakes.filter(function(p) { return p.front; }), sprite, true, kit.night()); },
      // Off it all comes.
      tapped: function(pile) {
        const ledge = kit.where(pile);
        const many = Math.min(look.snow ? 22 : 16, Math.round(ledge.w / (look.snow ? 18 : 12)));
        if (look.snow) {
          pile.sliding = 0.5;
        } else {
          pile.heap = pile.heap.map(function() { return 0.06 + Math.random() * 0.08; });
          pile.stale = true;
        }
        for (let i = 0; i < many; i++) {
          const share = (i + Math.random()) / many;
          if (look.snow && pile.tops[Math.round(share * (pile.heap.length - 1))] > -1.5) continue;
          const p = lift(ledge, share);
          p.vy = look.snow ? Math.random() * 30 : -40 - Math.random() * 70;
          p.vx = (Math.random() - 0.5) * (look.snow ? 50 : 220);
        }
      },
      edge: {
        deep: look.pile.deep,
        up: 1,
        down: 0.75,
        grow: function(pile, dt) {
          if (!pile.sliding) return false;
          pile.sliding = Math.max(0, pile.sliding - dt);
          const left = Math.exp(-dt * 11);
          pile.heap = pile.heap.map(function(high) { return 0.05 + (high - 0.05) * left; });
          return true;
        },
        draw: function(c, pile, night) {
          const n = pile.heap.length;
          const tops = [];
          const lows = [];
          for (let i = 0; i < n; i++) {
            const arc = pile.arc(i * pile.step);
            const end = Math.min(1, Math.min(i, n - 1 - i) * pile.step / (pile.deep * 1.3));
            const taper = Math.sqrt(1 - (1 - end) * (1 - end));
            const soft = (pile.heap[Math.max(0, i - 1)] + pile.heap[i] * 2 + pile.heap[Math.min(n - 1, i + 1)]) / 4;
            const drift = look.snow ? 0.76 + 0.17 * Math.sin(i * 0.18 + pile.seed) + 0.07 * Math.cos(i * 0.49 + pile.seed) : 1;
            tops.push(arc - soft * pile.deep * drift * taper);
            const drip = 0.5 + 0.5 * Math.sin(i * 0.65 + pile.seed) * Math.sin(i * 0.285 + pile.seed * 2);
            const overhang = look.snow ? 0.16 + drip * 0.34 : (0.8 + drip * 1.6) * 0.4;
            const drape = look.snow ? 3.5 * Math.min(1, soft * 3) * taper : 1;
            lows.push(arc + drape + overhang * soft * pile.deep * taper);
          }
          pile.tops = tops;
          look.pile.draw(c, tops, lows, pile.step, night, pile.seed, sprite);
        }
      }
    };
  }

  const RINGS = [[1, 26, 0], [0.74, 20, 0], [0.48, 14, 1], [0.25, 8, 2]];

  function blooms(kit, look) {
    const flying = bits(kit);
    const colors = look.confetti;
    let afloat = [];
    const glow = kit.picture(128, function(c) {
      const light = c.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
      light.addColorStop(0, 'rgba(255, 246, 214, 0.9)');
      light.addColorStop(0.3, 'rgba(255, 226, 190, 0.32)');
      light.addColorStop(1, 'rgba(255, 220, 200, 0)');
      c.fillStyle = light;
      c.fillRect(0, 0, 1, 1);
    });
    const MOST = 7;
    let open = [];
    let year = new Date().getFullYear();
    let wait = 0.6;
    let turn = 0;
    let party = 0;

    function bloom(x, y, wide, o) {
      const colors = kit.fireColors();
      const first = Math.floor(Math.random() * colors.length);
      open.push(Object.assign({ x: x, y: y, from: y, rise: 0, wide: wide, strength: 1, age: 0, long: 2.7, turn: Math.random(), colors: [colors[first], colors[(first + 2) % colors.length], '#fff1c9'] }, o));
      if (open.length > MOST) open.shift();
    }

    function inTheSky(grand) {
      const view = kit.view();
      const high = kit.skyHeight();
      const spot = look.fireworkSpots[turn % look.fireworkSpots.length];
      turn += 1;
      const size = Math.min(view.w * 0.16, high * 0.5) * between(0.75, 1.05) * (grand ? 1.3 : 1);
      bloom(view.w * (spot[0] + between(-0.02, 0.02)), high * (spot[1] + between(-0.04, 0.04)), size, { rise: 0.8, from: high, sky: true });
    }

    function drawOne(c, p) {
      if (p.age < p.rise) {
        const u = 1 - Math.pow(1 - p.age / p.rise, 2);
        const y = p.from + (p.y - p.from) * u;
        c.globalAlpha = 0.75;
        c.strokeStyle = '#ffe7b8';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(p.x, y + p.wide * 0.35 * (1 - u) + 5);
        c.lineTo(p.x, y);
        c.stroke();
        return;
      }
      const v = (p.age - p.rise) / p.long;
      const out = 1 - Math.pow(1 - Math.min(1, v * 1.5), 3);
      const fade = Math.min(1, (1 - v) * 1.7) * p.strength;
      const halo = p.wide * (0.7 + out * 0.75);
      c.globalAlpha = 0.55 * p.strength * Math.pow(1 - v, 1.6);
      c.drawImage(glow, p.x - halo, p.y - halo, halo * 2, halo * 2);
      const ends = Math.max(1.3, Math.min(4.6, p.wide * 0.027));
      RINGS.forEach(function(ring) {
        const reach = p.wide * ring[0] * out;
        const near = reach * Math.min(0.94, 0.5 + v * 0.6);
        const sink = p.wide * 0.42 * v * v;
        c.strokeStyle = c.fillStyle = p.colors[ring[2]];
        c.lineWidth = ends * 0.8;
        const lines = new Path2D();
        const dots = new Path2D();
        for (let i = 0; i < ring[1]; i++) {
          const a = (i + p.turn + ring[0]) / ring[1] * TAU;
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const x = p.x + cos * reach;
          const y = p.y + sin * reach + sink;
          lines.moveTo(p.x + cos * near, p.y + sin * near + sink * 0.6);
          lines.lineTo(x, y);
          dots.moveTo(x + ends, y);
          dots.arc(x, y, ends, 0, TAU);
        }
        c.globalAlpha = fade * 0.75;
        c.stroke(lines);
        [[2.6, 0.16], [4.4, 0.09]].forEach(function(haze) {
          c.globalAlpha = fade * haze[1] * Math.pow(1 - v, 2);
          c.lineWidth = ends * haze[0];
          c.stroke(lines);
        });
        c.globalAlpha = fade;
        c.fill(dots);
      });
    }

    function draw(c, sky) {
      c.lineCap = 'round';
      open.forEach(function(p) { if (!!p.sky === sky) drawOne(c, p); });
      c.globalAlpha = 1;
    }

    function release(anywhere) {
      const view = kit.view();
      const r = Math.min(view.w, view.h) * between(0.026, 0.044);
      const side = Math.random() < 0.5 ? between(0.01, 0.2) : between(0.8, 0.99);
      return { x: view.w * side, y: anywhere ? Math.random() * view.h : view.h + r * 4, r: r, v: between(20, 38), wave: Math.random() * TAU, star: Math.random() < 0.3, color: pick(colors.slice(0, 5)) };
    }

    function scrap(c, p) {
      A.at(c, p.x, p.y, p.r, p.turn, function() { A.box(c, -0.9, -0.4, 1.8, 0.8, 0.15, p.color); });
    }

    function toss(x, y, many, fast) {
      for (let i = 0; i < many; i++) {
        const a = between(-Math.PI * 0.95, -Math.PI * 0.05);
        const v = fast * between(0.4, 1);
        flying.add({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: between(3, 5.5), color: pick(colors), life: between(0.45, 0.9), pull: 240, drag: 1.4, draw: scrap });
      }
    }

    function drawAfloat(c) {
      afloat.forEach(function(p) {
        const lean = Math.sin(p.wave) * 0.1;
        A.line(c, [0, 1, 2, 3, 4, 5].map(function(k) { return [p.x + Math.sin(p.wave + k) * p.r * 0.12, p.y + p.r * (1 + k * 0.45)]; }), 'rgba(255, 244, 214, 0.75)', 1.4);
        A.at(c, p.x, p.y, p.r, lean, function() { A.foilBalloon(c, p.color, p.star); });
      });
    }

    return {
      fill: function() {
        afloat = [];
        for (let i = 0; i < 7 * kit.many(); i++) if (kit.hasBack) afloat.push(release(true));
        if (!kit.still || !kit.hasBack) return;
        open = [];
        look.fireworkSpots.slice(0, 3).forEach(function(_, i) {
          inTheSky(false);
          open[i].age = 1.7 + i * 0.25;
        });
      },
      step: function(dt, t) {
        flying.step(dt);
        afloat = afloat.map(function(p) {
          p.y -= p.v * dt;
          p.wave += dt * 0.9;
          p.x += Math.cos(p.wave) * p.r * 0.2 * dt;
          return p.y < -p.r * 4 ? release(false) : p;
        });
        open = open.filter(function(p) {
          p.age += dt;
          return p.age < p.rise + p.long;
        });
        const now = new Date().getFullYear();
        if (now !== year) {
          year = now;
          party = 16;
          wait = 0;
        }
        wait -= dt;
        if (wait > 0 || !kit.hasBack) return;
        inTheSky(party > 0);
        party = Math.max(0, party - 1);
        wait = party ? 0.7 : between(1.6, 2.9);
      },
      behind: function(c, t) {
        draw(c, true);
        drawAfloat(c);
      },
      front: function(c, t) {
        draw(c, false);
        flying.draw(c);
      },
      touch: function(x, y) {
        const view = kit.view();
        const small = Math.min(view.w, view.h);
        afloat = afloat.map(function(p) {
          if (Math.hypot(p.x - x, p.y - y) > Math.max(40, p.r * 1.3)) return p;
          toss(p.x, p.y, 16, 190);
          return release(false);
        });
        if (kit.sheltered) bloom(x, y, small * (kit.roomy ? 0.24 : 0.075), { long: kit.roomy ? 2.3 : 1.1 });
        else if (kit.roomy) bloom(x, y, small * 0.24, { long: 0.95, strength: 0.5 });
      },
      cheer: function() {
        if (!kit.roomy) return;
        const view = kit.view();
        [0.14, 0.86, 0.5].forEach(function(at) { bloom(view.w * at, view.h * between(0.2, 0.45), Math.min(view.w, view.h) * 0.2, {}); });
      },
      tapped: function(pile, x) {
        const at = kit.where(pile);
        toss(Math.max(at.x, Math.min(at.x + at.w, x)), at.y, 14, 230);
        pile.grown = 0.25;
        pile.stale = true;
      },
      edge: {
        deep: 1, up: 1.5, down: 2.1,
        grow: growing(4),
        draw: function(c, pile) {
          const d = pile.deep;
          const long = d * 1.25;
          const many = Math.max(3, Math.round(pile.along / long));
          const wide = pile.along / many;
          const color = colors[Math.floor(pile.seed * 7) % 4];
          const dark = A.mix(color, '#3a2470', 0.3);
          const shown = Math.ceil(many / 2 * Math.min(1, pile.grown * 1.5));
          const lift = function(x) { return pile.arc(Math.max(1, Math.min(pile.along - 1, x))) + Math.sin(x / pile.along * Math.PI * Math.max(2, Math.round(pile.along / (d * 9)))) * d * 0.16; };
          for (let i = 0; i < many; i++) {
            if (i >= shown && i < many - shown) continue;
            const x = i * wide;
            const a = lift(x);
            const b = lift(x + wide);
            const fat = d * 0.34;
            c.beginPath();
            c.moveTo(x, a);
            c.quadraticCurveTo(x + wide * 0.5, (a + b) / 2 - fat * 1.5, x + wide, b);
            c.quadraticCurveTo(x + wide * 0.5, (a + b) / 2 + fat * 1.5, x, a);
            c.fillStyle = i % 2 ? dark : color;
            c.fill();
          }
          [0, 1].forEach(function(end) {
            const way = end ? -1 : 1;
            [[0.4, 1.7, color]].forEach(function(curl) {
              const from = end ? pile.along - curl[0] * d : curl[0] * d;
              const points = [];
              const length = curl[1] * d * Math.min(1, pile.grown * 1.3);
              for (let y = 0; y <= length; y += 1.5) points.push([from + way * Math.sin(y / d * 5.2) * d * 0.2 * Math.min(1, y / d * 2), pile.arc(Math.max(1, Math.min(pile.along - 1, from))) + y]);
              if (points.length > 1) A.line(c, points, curl[2], d * 0.17);
            });
          });
          spots(pile, d * 13, function(x, arc, size, rand) {
            if (x < d * 1.5 || x > pile.along - d * 1.5) return;
            A.at(c, x, arc - d * 0.12, d * 1.05 * size, (rand() - 0.5) * 0.5, function() { (rand() < 0.35 ? look.hat : A.foilStar)(c); });
          });
        }
      }
    };
  }

  // The wind and its leaves, and a turkey who takes a walk along the top of things.
  function harvest(kit, look) {
    const leaves = drift(kit, look);
    const turkey = walker(kit, {
      tall: [30, 62], every: [5, 10], speed: 1.15,
      draw: function(c, s, t, who) {
        const step = who.age * 9;
        c.translate(0, -Math.abs(Math.sin(step)) * s * 0.05);
        c.rotate(Math.sin(step) * 0.09);
        A.turkey(c, 0, 0, s);
      }
    });
    return Object.assign({}, leaves, {
      step: function(dt, t) {
        leaves.step(dt, t);
        turkey.step(dt);
      },
      front: function(c, t) {
        turkey.draw(c, t);
        leaves.front(c, t);
      },
      tapped: function(pile) {
        leaves.tapped(pile);
        turkey.shoo(pile);
      }
    });
  }

  // ---- Valentine's Day: roses climb along things, and hearts float up and pop -----------------

  const ROSES = ['#e8315f', '#ff7ea2', '#ffffff', '#ff4777'];

  function rose(c, x, y, r, color) {
    A.dot(c, x, y, r, A.mix(color, '#8e0f3c', 0.34));
    for (let i = 0; i < 5; i++) A.dot(c, x + Math.cos(i * TAU / 5 - 0.6) * r * 0.42, y + Math.sin(i * TAU / 5 - 0.6) * r * 0.42, r * 0.5, i % 2 ? color : A.mix(color, '#ffffff', 0.22));
    A.dot(c, x, y, r * 0.42, A.mix(color, '#8e0f3c', 0.24));
    A.dot(c, x - r * 0.06, y - r * 0.08, r * 0.24, color);
  }

  function hearts(kit) {
    const colors = ['#ff5c8a', '#e8315f', '#ff9ab8', '#ff4777'];
    const flying = bits(kit);
    let all = [];

    function rise(isFront, anywhere) {
      const view = kit.view();
      const p = { front: isFront, x: Math.random() * view.w, y: anywhere ? Math.random() * view.h : view.h + 24, r: isFront ? between(7, 15) : between(12, 30), v: isFront ? between(26, 60) : between(14, 32), wave: Math.random() * 6, color: pick(colors), top: view.h * between(0.05, 0.6), size: anywhere ? 1 : 0.4 };
      if (isFront && !anywhere && Math.random() < 0.6) {
        const seat = flowerSeat(kit);
        if (seat) {
          p.x = seat.x;
          p.y = seat.y;
          p.color = seat.bloom.color;
          p.top = Math.max(24, p.y - between(60, 260));
        }
      }
      return p;
    }

    function burst(p) {
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * TAU + Math.random();
        const v = between(50, 130);
        flying.add({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, r: p.r * between(0.28, 0.5), color: i % 3 ? p.color : '#ffffff', life: 0.8, pull: 60, drag: 2, draw: function(c, q) { A.heart(c, q.x, q.y, q.r, q.color, Math.sin(q.turn) * 0.5); } });
      }
    }

    function draw(c, isFront) {
      all.forEach(function(p) {
        if (p.front !== isFront) return;
        const beat = 1 + Math.sin(p.wave * 3) * 0.06;
        c.globalAlpha = isFront ? 0.9 : 0.4;
        const r = p.r * beat * Math.min(1, p.size);
        A.heart(c, p.x, p.y, r, p.color, Math.sin(p.wave) * 0.24);
        A.dot(c, p.x - r * 0.36, p.y - r * 0.32, r * 0.13, 'rgba(255, 255, 255, 0.85)');
      });
      c.globalAlpha = 1;
    }

    return {
      fill: function() {
        all = [];
        for (let i = 0; i < 12 * kit.many(); i++) all.push(rise(true, true));
        if (kit.hasBack) for (let i = 0; i < 16 * kit.many(); i++) all.push(rise(false, true));
      },
      step: function(dt) {
        flying.step(dt);
        all = all.map(function(p) {
          p.y -= p.v * dt;
          p.x += Math.cos(p.wave) * p.r * 1.54 * dt;
          p.wave += dt * 1.1;
          p.size += dt * 0.8;
          if (p.front && p.y < p.top) {
            burst(p);
            return rise(true, false);
          }
          return p.y < -40 ? rise(p.front, false) : p;
        });
      },
      behind: function(c) { draw(c, false); },
      front: function(c) {
        draw(c, true);
        flying.draw(c);
      },
      touch: function(x, y) {
        all = all.map(function(p) {
          if (!p.front || Math.hypot(p.x - x, p.y - y) > 44) return p;
          burst(p);
          return rise(true, false);
        });
      },
      // The petals come off, and it all grows again.
      tapped: function(pile, x) {
        scatterPetals(kit, pile, x, flying, function(c, q) {
          A.at(c, q.x, q.y, q.r, q.turn, function() { A.petal(c, q.color); });
        });
      },
      edge: {
        deep: 1, up: 1.05, down: 1.1,
        grow: growing(11),
        draw: function(c, pile) {
          const d = pile.deep;
          const wave = function(x) { return pile.arc(x) + Math.sin(x / d * 0.9 + pile.seed) * d * 0.24; };
          pile.blooms = [];
          // The stem comes in from both ends.
          const reach = pile.along * 0.5 * Math.min(1, pile.grown * 1.4);
          [0, 1].forEach(function(end) {
            const points = [];
            for (let x = 0; x <= reach; x += 4) points.push([end ? pile.along - x : x, wave(end ? pile.along - x : x)]);
            if (points.length > 1) A.line(c, points, '#4f9e5a', Math.max(1.4, d * 0.13));
          });
          spots(pile, d * 1.15, function(x, arc, size, rand, i) {
            const lean = i % 2 ? 0.5 : -0.5;
            A.leaf(c, x + lean * d * 0.3, wave(x) + (i % 3 - 1) * d * 0.3, d * 0.4 * size, i % 2 ? '#5fb267' : '#4a9a58', (i % 2 ? 1 : -1) * (0.9 + rand()));
          }, true);
          spots(pile, d * 2.5, function(x, arc, size, rand) {
            const y = wave(x) - d * 0.04;
            const color = ROSES[Math.floor(rand() * ROSES.length)];
            rose(c, x, y, d * (0.42 + rand() * 0.16) * size, color);
            if (size > 0.5) pile.blooms.push({ x: pile.inset + x, y: y, color: color });
          }, true);
        }
      }
    };
  }

  // ---- St. Patrick's Day: clovers sprout, coins bounce from card to card, someone is hiding --------

  function gold(kit) {
    const flying = bits(kit);
    let coins = [];
    let wait = 0.5;

    function glint(x, y, much) {
      for (let i = 0; i < much; i++) flying.add({ x: x, y: y, vx: between(-80, 80), vy: between(-90, 20), r: between(2.4, 4.6), color: pick(['#fff2b3', '#ffcf33', '#ffffff']), life: 0.55, pull: 120, drag: 2, draw: function(c, q) { A.star(c, q.x, q.y, q.r, q.color, 4); } });
    }

    function toss(x, y, vx, vy) {
      if (coins.length < 14) coins.push({ x: x, y: y, vx: vx, vy: vy, r: between(8, 12), turn: Math.random() * 6, hits: 0, rest: 0 });
    }

    const hiding = walker(kit, {
      tall: [38, 78], every: [4, 8], stay: 3.4,
      came: function(who) { who.thrown = 0; },
      going: function(who, at) {
        // A handful of gold over the side while he waves.
        if (who.thrown < 5 && who.age > 1 + who.thrown * 0.32) {
          who.thrown += 1;
          toss(at.x + who.from + who.tall * 0.3, at.y - who.tall * 0.7, between(-150, 150), between(-260, -150));
        }
      },
      draw: function(c, s, t) {
        c.scale(s / 96, s / 96);
        c.rotate(Math.sin(t * 2.4) * 0.06);
        c.translate(0, -18);
        A.leprechaun(c, t);
      }
    });

    return {
      fill: function() { coins = []; },
      step: function(dt) {
        const view = kit.view();
        flying.step(dt);
        hiding.step(dt);
        wait -= dt;
        if (wait < 0) {
          wait = between(0.9, 2.2) / kit.many();
          toss(Math.random() * view.w, -14, between(-70, 70), between(20, 90));
        }
        const ledges = kit.ledges();
        coins = coins.filter(function(p) {
          if (p.rest) {
            p.rest += dt;
            const at = kit.where(p.on);
            if (at && p.rest < 2.2) {
              p.x = at.x + p.at;
              p.y = rim(at, p.x) - p.r;
              return true;
            }
            glint(p.x, p.y, 6);
            return false;
          }
          p.vy += 620 * dt;
          const was = p.y + p.r;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.turn += dt * 8;
          if (p.vy > 0) {
            ledges.some(function(ledge) {
              if (p.x < ledge.x + ledge.pile.inset || p.x > ledge.x + ledge.w - ledge.pile.inset) return false;
              const top = rim(ledge, p.x);
              if (was > top + 2 || p.y + p.r < top) return false;
              p.y = top - p.r;
              p.hits += 1;
              glint(p.x, top, 3);
              if (p.hits > 3 || p.vy < 90) {
                p.rest = 0.01;
                p.on = ledge.pile;
                p.at = p.x - ledge.x;
              } else {
                p.vy *= -0.56;
                p.vx = p.vx * 0.9 + between(-40, 40);
              }
              return true;
            });
          }
          return p.y < view.h + 20 && p.x > -30 && p.x < view.w + 30;
        });
      },
      behind: function() {},
      front: function(c, t) {
        hiding.draw(c, t);
        coins.forEach(function(p) {
          c.save();
          c.translate(p.x, p.y);
          c.scale(p.rest ? 1 : Math.max(0.16, Math.abs(Math.cos(p.turn))), 1);
          A.coin(c, p.r);
          c.restore();
        });
        flying.draw(c);
      },
      touch: function(x, y) {
        coins = coins.filter(function(p) {
          if (Math.hypot(p.x - x, p.y - y) > 40) return true;
          glint(p.x, p.y, 10);
          return false;
        });
      },
      tapped: function(pile, x) {
        const at = kit.where(pile);
        coins.forEach(function(p) {
          if (!p.rest || p.on !== pile) return;
          p.rest = 0;
          p.hits = 0;
          p.vy = -between(150, 220);
          p.vx = (p.x < x ? -1 : 1) * between(50, 110);
        });
        for (let i = 0; i < Math.min(12, at.w / 16); i++) flying.add({ x: at.x + Math.random() * at.w, y: at.y, vx: between(-90, 90), vy: between(-190, -70), r: between(4, 7), color: pick(['#2f9e52', '#5cc97a', '#7be08f']), life: 1.1, pull: 320, draw: function(c, q) { A.clover(c, q.x, q.y, q.r, q.color, 3, q.turn); } });
        hiding.shoo(pile);
        pile.grown = 0.05;
        pile.stale = true;
      },
      edge: {
        deep: 1, up: 1.05, down: 0.35,
        grow: growing(8),
        draw: function(c, pile) {
          const d = Math.min(pile.deep, 12);
          spots(pile, Math.max(44, d * 5), function(x, arc, size, rand, i) {
            const count = 1 + Math.floor(rand() * 3);
            const side = rand() < 0.5 ? 1 : -1;
            for (let k = count - 1; k >= 0; k--) {
              const scale = d * size * (k ? 0.55 + rand() * 0.24 : 1) * Math.max(0.55, pile.short);
              const tall = scale * (0.42 + rand() * 0.16);
              const lean = k ? side * (k === 1 ? -1 : 1) * d * 0.86 : (rand() - 0.5) * d * 0.3;
              const green = ['#2f9e52', '#3fb565', '#22893f', '#5cc97a'][Math.floor(rand() * 4)];
              A.line(c, [[x + lean * 0.55, arc + d * 0.15], [x + lean, arc - tall]], A.mix(green, '#0b3d1c', 0.25), Math.max(1, d * 0.1));
              A.clover(c, x + lean, arc - tall, scale * 0.42, green, !k && i % 5 === 2 ? 4 : 3, lean * 0.64 / d);
            }
          });
        }
      }
    };
  }

  // ---- Easter: butterflies that sit down on things, and a bunny with eggs that hatch -----------------

  const WINGS = [['#ff9fc2', '#ffd6e4'], ['#7cc8f2', '#d8f0ff'], ['#ffc83d', '#fff0b8'], ['#a98cf0', '#e3d8ff'], ['#ff9a6b', '#ffe0cf']];

  function butterfly(c, p, t) {
    const open = p.on ? 0.55 + 0.45 * Math.sin(t * 2.2 + p.beat) : Math.abs(Math.sin(t * 13 + p.beat)) * 0.85 + 0.15;
    A.at(c, p.x, p.y, p.r / 20, p.lean, function() {
      [-1, 1].forEach(function(side) {
        c.save();
        c.scale(side * open, 1);
        A.at(c, 9, -8, 1, 0.5, function() { A.dot(c, 0, 0, 9, p.color[0], 12); A.dot(c, 1, -3, 4.4, p.color[1], 6); });
        A.at(c, 7.5, 8, 1, -0.5, function() { A.dot(c, 0, 0, 6.6, A.mix(p.color[0], '#5a2f7a', 0.12), 9); A.dot(c, 0.6, 1.4, 3, p.color[1], 4.4); });
        c.restore();
        A.line(c, [[0, -9], [side * 4, -16], [side * 7, -18]], '#5a4660', 1.3);
      });
      A.dot(c, 0, 0, 2.6, '#5a4660', 10);
    });
  }

  function chick(c, h, t) {
    c.scale(h / 60, h / 60);
    A.dot(c, 0, -20, 19, '#ffe066', 20);
    [-1, 1].forEach(function(side) {
      A.dot(c, side * 7, -25, 2.6, '#33231a');
      A.dot(c, side * 17, -17 + Math.sin(t * 12) * 2, 5, '#ffd23f', 8);
    });
    A.shape(c, [[-4.6, -20], [4.6, -20], [0, -14]], '#ff9f2e');
    A.line(c, [[0, -40], [-2, -46]], '#ffd23f', 3);
    A.line(c, [[1, -40], [5, -45]], '#ffd23f', 3);
  }

  function spring(kit) {
    const flying = bits(kit);
    let all = [];
    let eggs = [];

    function leave(p, startled) {
      const view = kit.view();
      if (p.on || startled) p.vy = -between(45, 100);
      p.on = null;
      const seat = !startled && p.front && Math.random() < 0.7 && flowerSeat(kit);
      p.goal = seat || { x: Math.random() * view.w, y: view.h * between(0.1, 0.9) };
    }

    function newOne(isFront) {
      const view = kit.view();
      const p = { front: isFront, x: Math.random() * view.w, y: Math.random() * view.h, vx: 0, vy: 0, r: isFront ? between(11, 17) : between(8, 13), color: pick(WINGS), beat: Math.random() * 6, lean: 0, sat: 0 };
      p.goal = { x: Math.random() * view.w, y: Math.random() * view.h };
      return p;
    }

    const bunny = walker(kit, {
      tall: [36, 74], every: [5, 9], speed: 1.35,
      came: function(who) { who.laid = 0; },
      going: function(who, at) {
        // An egg stays behind at every other hop.
        if (who.along > (who.laid + 1) * 0.27 && who.laid < 3 && eggs.length < 8) {
          who.laid += 1;
          eggs.push({ pile: who.pile, at: who.from + (who.to - who.from) * who.along - who.side * who.tall * 0.2, h: Math.max(13, who.tall * 0.36), age: 0, kind: Math.floor(Math.random() * 5), hatch: between(5, 9) });
        }
      },
      draw: function(c, s, t, who) {
        const hop = Math.abs(Math.sin(who.age * 5.2));
        c.translate(0, -hop * s * 0.2);
        c.scale(1 + (1 - hop) * 0.07, 1 - (1 - hop) * 0.07);
        c.rotate(who.side * (hop - 0.5) * 0.1);
        A.bunny(c, 0, 0, s);
      }
    });

    return {
      fill: function() {
        all = [];
        eggs = [];
        for (let i = 0; i < 8 * kit.many(); i++) all.push(newOne(true));
        if (kit.hasBack) for (let i = 0; i < 6 * kit.many(); i++) all.push(newOne(false));
      },
      step: function(dt, t) {
        flying.step(dt);
        bunny.step(dt);
        eggs = eggs.filter(function(egg) {
          egg.age += dt;
          return egg.age < egg.hatch + 4 && kit.where(egg.pile);
        });
        all.forEach(function(p) {
          const seat = p.goal.pile && kit.where(p.goal.pile);
          if (p.goal.pile && !seat) {
            leave(p);
            return;
          }
          const x = seat ? seat.x + p.goal.bloom.x : p.goal.x;
          const y = seat ? seat.y + p.goal.bloom.y - p.r * 0.5 : p.goal.y;
          if (p.on) {
            p.x = x;
            p.y = y;
            p.sat -= dt;
            if (p.sat < 0) leave(p);
            return;
          }
          const far = Math.hypot(x - p.x, y - p.y) || 1;
          const speed = Math.min(p.front ? 105 : 60, far * 1.6 + 12);
          p.vx += ((x - p.x) / far * speed - p.vx) * Math.min(1, dt * 2);
          p.vy += ((y - p.y) / far * speed - p.vy) * Math.min(1, dt * 2);
          const flutter = Math.min(1, far / 60);
          p.x += (p.vx + Math.sin(t * 3.1 + p.beat) * 34 * flutter) * dt;
          p.y += (p.vy + Math.sin(t * 5.3 + p.beat * 2) * 46 * flutter) * dt;
          p.lean = Math.max(-0.7, Math.min(0.7, p.vx * 0.008));
          if (far > 7) return;
          if (seat) {
            p.on = true;
            p.lean = 0;
            p.sat = between(4, 10);
          } else leave(p);
        });
      },
      behind: function(c, t) { all.forEach(function(p) { if (!p.front) butterfly(c, p, t); }); },
      front: function(c, t) {
        eggs.forEach(function(egg) {
          const at = kit.where(egg.pile);
          if (!at) return;
          const left = egg.hatch - egg.age;
          c.save();
          c.beginPath();
          c.rect(0, 0, kit.view().w, at.y + 1);
          c.clip();
          c.translate(at.x + egg.at, at.y - egg.pile.deep * 0.75);
          if (left > 0) {
            const drop = pop(egg.age / 0.3);
            c.scale(drop, drop);
            A.paintedEgg(c, 0, 0, egg.h, egg.kind, left < 1.6 ? Math.sin(t * 26) * 0.16 * (1.6 - left) / 1.6 : 0);
          } else {
            // Out it comes, with the top of the shell on its head.
            const up = Math.min(pop(-left / 0.35), smooth((4 + left) / 0.4));
            c.save();
            c.translate(0, egg.h * (1 - up) - Math.abs(Math.sin(-left * 7)) * egg.h * 0.16 * up);
            chick(c, egg.h * 1.15, t);
            c.beginPath();
            c.rect(-40, -80, 80, 36);
            c.clip();
            A.paintedEgg(c, 0, -14, 46, egg.kind, 0.1);
            c.restore();
          }
          c.restore();
        });
        bunny.draw(c, t);
        all.forEach(function(p) { if (p.front) butterfly(c, p, t); });
        flying.draw(c);
      },
      touch: function(x, y) {
        eggs.forEach(function(egg) {
          const at = kit.where(egg.pile);
          if (at && Math.hypot(x - at.x - egg.at, y - at.y + egg.pile.deep * 0.75 + egg.h / 2) < Math.max(22, egg.h)) {
            egg.hatch = Math.min(egg.hatch, egg.age + 0.45);
          }
        });
        all.forEach(function(p) {
          if (!p.front || Math.hypot(p.x - x, p.y - y) > 70) return;
          leave(p, true);
          p.vx = (p.x - x) * 5;
          p.vy = (p.y - y) * 5 - 60;
        });
      },
      tapped: function(pile, x) {
        bunny.shoo(pile);
        all.forEach(function(p) { if (p.goal.pile === pile) leave(p, true); });
        scatterPetals(kit, pile, x, flying, function(c, q) { A.flower(c, q.x, q.y, q.r, q.color); });
      },
      edge: {
        deep: 1, up: 1.5, down: 0.5,
        grow: growing(9),
        draw: function(c, pile) {
          const d = pile.deep;
          const blades = A.dice(Math.floor(pile.seed * 31));
          pile.blooms = [];
          for (let x = d * 0.1; x < pile.along - d * 0.1; x += d * 0.2) {
            const arc = pile.arc(x);
            const tall = d * (0.35 + blades() * 0.5) * (0.4 + 0.6 * pile.grown) * Math.max(0.6, pile.short);
            const lean = (blades() - 0.5) * d * 0.4;
            A.shape(c, [[x - d * 0.09, arc + d * 0.24], [x + lean, arc - tall], [x + d * 0.11, arc + d * 0.24]], ['#6cbb5c', '#83cc6e', '#57a84e'][Math.floor(blades() * 3)]);
          }
          spots(pile, d * 1.9, function(x, arc, size, rand, i) {
            const color = ['#ff7a9c', '#ffd23f', '#a98cf0', '#ffffff', '#ff9fc2'][Math.floor(rand() * 5)];
            const h = d * 1.5 * size * Math.max(0.6, pile.short);
            const y = i % 2 ? arc + d * 0.2 - h * 0.8 : arc - d * 0.35 * size;
            if (i % 2) A.tulip(c, x, arc + d * 0.2, h, color);
            else A.flower(c, x, y, d * 0.42 * size, color);
            if (size > 0.5) pile.blooms.push({ x: pile.inset + x, y: y, color: color });
          });
        }
      }
    };
  }

  // ---- The Fourth of July: bunting, and a fuse that runs along things and sets off a rocket ------------

  function rockets(kit) {
    const flying = bits(kit);
    let fuse = null;
    let wait = 1.2;
    let shells = [];

    function shower(x, y, many, fast, color) {
      for (let i = 0; i < many; i++) {
        const a = Math.random() * TAU;
        const v = fast * between(0.4, 1);
        flying.add({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fast * 0.2, r: between(1.8, 3.2), color: color || pick(['#ffb52e', '#ffd54f', '#ff8a3c']), life: between(0.3, 0.7), pull: 300, bounce: 0.4, draw: spark });
      }
    }

    // Opens in one of a few ways: a ball, a ring inside a ring, or a star.
    function open(shell) {
      const color = pick(kit.fireColors());
      const other = pick(kit.fireColors());
      const kind = Math.floor(Math.random() * 3);
      const many = 34;
      for (let i = 0; i < many; i++) {
        const a = i / many * TAU - Math.PI / 2;
        const far = kind === 0 ? between(0.3, 1) : kind === 1 ? (i % 2 ? 1 : 0.55) : 0.55 + 0.5 * Math.pow(Math.abs(((i / many * 5) % 1) - 0.5) * 2, 1.4);
        flying.add({ x: shell.x, y: shell.y, vx: Math.cos(a) * shell.wide * 2.6 * far, vy: Math.sin(a) * shell.wide * 2.6 * far, r: 3.6, color: i % 2 ? other : color, life: between(1, 1.5), pull: 90, drag: 2.1, bounce: 0.35, draw: spark });
      }
    }

    function launch(x, y, high) {
      const view = kit.view();
      const climb = Math.min(y - 24, high);
      shells.push({ x: x, y: y, from: y, top: y - climb, age: 0, long: Math.min(0.7, Math.sqrt(climb) / 18), wide: Math.min(view.w, view.h, climb * 6) * between(0.09, 0.14) });
    }

    function light(at, share) {
      const x = at.x + at.pile.inset + share * at.pile.along;
      fuse = { pile: at.pile, share: share, side: share < 0.5 ? 1 : -1, x: x, y: rim(at, x) };
    }

    return {
      fill: function() {
        fuse = null;
        shells = [];
      },
      step: function(dt) {
        flying.step(dt);
        const view = kit.view();
        if (fuse) {
          const at = kit.where(fuse.pile);
          if (!at || at.y <= 40 || at.y >= view.h) fuse = null;
          else {
            fuse.share = Math.max(0, Math.min(1, fuse.share + fuse.side * dt * 230 / at.pile.along));
            fuse.x = at.x + at.pile.inset + at.pile.along * fuse.share;
            fuse.y = rim(at, fuse.x);
            shower(fuse.x, fuse.y, 2, 130);
            if (fuse.share === 0 || fuse.share === 1) {
              launch(fuse.x, fuse.y, between(120, 280));
              fuse = null;
            }
          }
        } else {
          wait -= dt;
          if (wait < 0) {
            wait = between(1.2, 3) / kit.many();
            const ledges = kit.ledges().filter(function(ledge) { return ledge.y > 40 && ledge.y < view.h && ledge.w > 90; });
            if (ledges.length && Math.random() < 0.75) light(pick(ledges), Math.random() < 0.5 ? 0 : 1);
            // Up from the bottom of the page, to the sides of what she is looking at.
            else launch(view.w * (Math.random() < 0.5 ? between(0.04, 0.16) : between(0.84, 0.96)), view.h, view.h * between(0.45, 0.8));
          }
        }
        shells = shells.filter(function(p) {
          p.age += dt;
          const u = Math.min(1, p.age / p.long);
          p.y = p.from + (p.top - p.from) * (1 - (1 - u) * (1 - u));
          flying.add({ x: p.x, y: p.y, vx: between(-14, 14), vy: 50, r: 2, color: '#ffc861', life: 0.4, pull: 60, draw: spark });
          if (u < 1) return true;
          open(p);
          return false;
        });
      },
      behind: function() {},
      front: function(c) {
        if (fuse) {
          const g = c.createRadialGradient(fuse.x, fuse.y, 0, fuse.x, fuse.y, 20);
          g.addColorStop(0, '#fff6d0');
          g.addColorStop(0.3, 'rgba(255, 190, 70, 0.7)');
          g.addColorStop(1, 'rgba(255, 170, 60, 0)');
          c.fillStyle = g;
          c.fillRect(fuse.x - 20, fuse.y - 20, 40, 40);
        }
        flying.draw(c);
      },
      // Everything she taps goes off.
      tapped: function(pile, x) {
        const at = kit.where(pile);
        if (at.y > 40 && at.w > 90) light(at, Math.max(0, Math.min(1, (x - at.x - pile.inset) / pile.along)));
        for (let i = 0; i < 5; i++) {
          const spot = at.x + pile.inset + pile.along * (i + 0.5) / 5;
          shower(spot, rim(at, spot), 7, 190, pick(kit.fireColors()));
        }
      },
      edge: {
        deep: 1, up: 0.4, down: 1.25,
        grow: function() { return false; },
        // Half rosettes in a row, as hung from a porch.
        draw: function(c, pile) {
          const d = pile.deep;
          const many = Math.max(1, Math.round(pile.along / (d * 3.1)));
          const wide = pile.along / many;
          for (let i = 0; i < many; i++) {
            const x = (i + 0.5) * wide;
            const arc = Math.min(pile.arc(i * wide + 2), pile.arc((i + 1) * wide - 2));
            [['#d8323f', 1], ['#ffffff', 0.74], ['#2b4c9b', 0.48]].forEach(function(band) {
              c.beginPath();
              c.ellipse(x, arc, wide * 0.5 * band[1], d * 1.12 * band[1], 0, 0, Math.PI);
              c.closePath();
              c.fillStyle = band[0];
              c.fill();
            });
            c.strokeStyle = 'rgba(30, 30, 70, 0.16)';
            c.lineWidth = 1;
            c.beginPath();
            for (let k = 1; k < 6; k++) {
              c.moveTo(x, arc);
              c.lineTo(x + Math.cos(k * Math.PI / 6) * wide * 0.5, arc + Math.sin(k * Math.PI / 6) * d * 1.12);
            }
            c.stroke();
            A.star(c, x, arc + d * 0.2, d * 0.2, '#ffffff');
          }
          for (let i = 0; i <= many; i++) A.dot(c, Math.max(d * 0.2, Math.min(pile.along - d * 0.2, i * wide)), pile.arc(Math.min(pile.along - 1, i * wide)), d * 0.2, '#ffd54f');
        }
      }
    };
  }

  // ---- Halloween: cobwebs, spiders on threads, ghosts that come and go, bats --------------------------

  function haunting(kit) {
    let ghosts = [];
    let bats = [];
    let spiders = [];
    let waitBats = between(2, 4);
    let waitSpider = 1;

    function newGhost(sooner) {
      const view = kit.view();
      // Over a game that covers the page they keep to the sides.
      const x = kit.hasBack ? Math.random() : Math.random() < 0.5 ? between(0.02, 0.1) : between(0.9, 0.98);
      return { x: view.w * x, y: view.h * between(0.18, 0.8), s: Math.min(view.w, view.h) * between(0.07, 0.13), age: sooner ? Math.random() * 5 : 0, long: between(6, 10), vx: kit.hasBack ? between(-22, 22) : between(-4, 4), wave: Math.random() * 6 };
    }

    function flock(x, y, many, side, spread) {
      for (let i = 0; i < many; i++) bats.push({ x: x - side * Math.random() * spread, y: y + between(-0.5, 0.5) * spread * 0.7, vx: side * between(170, 260), wave: Math.random() * 6, r: between(8, 17), fast: between(13, 19), up: between(-26, 10) });
    }

    function dropSpider(view) {
      const ledges = kit.ledges();
      const radius = between(9, 13);
      const anchors = ledges.filter(function(at) { return at.y >= 0 && at.y < 40; });
      if (!anchors.length) anchors.push({ x: view.w * 0.06, y: 0, h: 0, w: 0 }, { x: view.w * 0.94, y: 0, h: 0, w: 0 });
      const spaces = anchors.map(function(anchor) {
        const x = anchor.x + anchor.w / 2;
        const top = anchor.y + anchor.h;
        let low = top + view.h * between(0.12, 0.34);
        ledges.forEach(function(at) {
          if (at.y >= top && x >= at.x - radius * 2 && x <= at.x + at.w + radius * 2) low = Math.min(low, at.y - radius * 2);
        });
        return { x: x, top: top, low: low };
      }).filter(function(space) { return space.low - space.top > radius * 3; });
      if (!spaces.length) return;
      const space = pick(spaces);
      spiders.push({ x: space.x, top: space.top, low: space.low, age: 0, long: between(8, 14), r: radius });
    }

    const peeking = walker(kit, {
      tall: [36, 74], every: [3, 7], stay: 2.6,
      draw: function(c, s, t) {
        c.rotate(Math.sin(t * 3) * 0.08);
        c.translate(0, Math.sin(t * 4) * s * 0.03);
        A.ghost(c, 0, s * 0.06, s);
      }
    });

    return {
      fill: function() {
        ghosts = [];
        bats = [];
        spiders = [];
        for (let i = 0; i < (kit.hasBack ? 4 : 2) * kit.many(); i++) ghosts.push(newGhost(true));
      },
      step: function(dt) {
        const view = kit.view();
        peeking.step(dt);
        ghosts = ghosts.map(function(g) {
          g.age += dt;
          g.wave += dt;
          g.x += g.vx * dt;
          return g.age > g.long ? newGhost(false) : g;
        });
        waitBats -= dt;
        if (waitBats < 0) {
          waitBats = between(6, 11);
          const side = Math.random() < 0.5 ? 1 : -1;
          flock(side > 0 ? -20 : view.w + 20, view.h * between(0.12, 0.6), Math.round(9 * kit.many()) + 2, side, view.w * 0.22);
        }
        bats = bats.filter(function(b) {
          b.wave += dt;
          b.x += b.vx * dt;
          b.y += (Math.sin(b.wave * 4) * 60 + b.up) * dt;
          return b.x > -view.w * 0.4 && b.x < view.w * 1.4;
        });
        waitSpider -= dt;
        if (waitSpider < 0 && spiders.length < (view.w > 600 ? 3 : 1)) {
          waitSpider = between(3, 7);
          dropSpider(view);
        }
        spiders = spiders.filter(function(s) {
          s.age += dt;
          return s.age < s.long;
        });
      },
      behind: function(c, t) {
        const view = kit.view();
        ghosts.forEach(function(g) {
          c.globalAlpha = 0.85 * smooth(g.age / 1.6) * smooth((g.long - g.age) / 1.6);
          A.ghost(c, g.x + Math.sin(g.wave * 0.9) * 16, g.y + Math.sin(g.wave * 1.7) * 9, g.s);
        });
        // Fog along the ground.
        for (let i = 0; i < 7; i++) {
          const wide = view.w * (0.26 + (i % 3) * 0.07);
          const x = ((i * 0.21 * view.w + t * (9 + i * 3)) % (view.w + wide * 2)) - wide;
          const y = view.h * (0.93 + (i % 2) * 0.05);
          c.save();
          c.translate(x, y);
          c.scale(1, 0.24);
          const g = c.createRadialGradient(0, 0, 0, 0, 0, wide);
          g.addColorStop(0, 'rgba(235, 225, 255, 0.5)');
          g.addColorStop(1, 'rgba(235, 225, 255, 0)');
          c.fillStyle = g;
          c.fillRect(-wide, -wide, wide * 2, wide * 2);
          c.restore();
        }
        c.globalAlpha = 1;
      },
      front: function(c, t) {
        // Where the game covers the page the ghosts go over it, and can be seen through.
        if (!kit.hasBack) {
          ghosts.forEach(function(g) {
            c.globalAlpha = 0.3 * smooth(g.age / 1.6) * smooth((g.long - g.age) / 1.6);
            A.ghost(c, g.x, g.y + Math.sin(g.wave * 1.7) * 9, g.s * 0.8);
          });
          c.globalAlpha = 1;
        }
        peeking.draw(c, t);
        bats.forEach(function(b) { A.bat(c, b.x, b.y, b.r, '#4a3568', Math.sin(b.wave * b.fast)); });
        spiders.forEach(function(s) {
          const down = Math.min(smooth(s.age / 2.6), smooth((s.long - s.age) / 1.4));
          const swing = Math.sin(t * 1.3 + s.x) * 5 * down;
          const y = s.top - s.r * 2 + (s.low - s.top + s.r * 2) * down;
          A.line(c, [[s.x, s.top - 1], [s.x + swing, y]], 'rgba(175, 156, 203, 0.85)', 1.3);
          A.spider(c, s.x + swing, y, s.r, t);
        });
      },
      touch: function(x, y) {
        spiders.forEach(function(s) { if (Math.abs(s.x - x) < 44 && y < s.low + 60) s.long = Math.min(s.long, s.age + 1.4); });
      },
      // Out from behind it come some bats.
      tapped: function(pile) {
        const at = kit.where(pile);
        peeking.shoo(pile);
        [-1, 1].forEach(function(side) { flock(at.x + at.w * (0.5 + side * 0.2), at.y - 4, 3, side, at.w * 0.2); });
        bats.slice(-6).forEach(function(b) { b.up = -between(70, 160); });
      },
      edge: {
        deep: 1, up: 1.7, down: 2.2,
        grow: function() { return false; },
        draw: function(c, pile) {
          const d = pile.deep;
          const rand = A.dice(Math.floor(pile.seed * 71) + 3);
          c.lineCap = 'round';
          c.strokeStyle = 'rgba(146, 124, 184, 0.85)';
          c.lineWidth = Math.max(0.8, d * 0.055);
          // A web in each corner, one bigger than the other.
          const big = rand() < 0.5 ? 0 : 1;
          [0, 1].forEach(function(end) {
            const far = d * (end === big ? 2.5 : 1.5);
            const flip = end ? -1 : 1;
            const x0 = end ? pile.along : 0;
            const y0 = pile.arc(end ? pile.along : 0) * 0.75;
            const ways = [0.02, 0.36, 0.72, 1.1, 1.5];
            const at = function(a, r) { return [x0 + flip * Math.cos(a) * r, y0 + Math.sin(a) * r * 0.82]; };
            c.beginPath();
            ways.forEach(function(a) {
              const p = at(a, far);
              c.moveTo(x0, y0);
              c.lineTo(p[0], p[1]);
            });
            [0.34, 0.62, 0.9].forEach(function(ring) {
              for (let i = 0; i < ways.length - 1; i++) {
                const p = at(ways[i], far * ring);
                const q = at(ways[i + 1], far * ring);
                const m = at((ways[i] + ways[i + 1]) / 2, far * ring * 0.8);
                c.moveTo(p[0], p[1]);
                c.quadraticCurveTo(m[0], m[1], q[0], q[1]);
              }
            });
            c.stroke();
          });
          // Threads hanging in between.
          c.beginPath();
          const many = Math.max(1, Math.round(pile.along / (d * 5)));
          for (let i = 0; i < many; i++) {
            const x = pile.along * i / many;
            const x2 = pile.along * (i + 1) / many;
            c.moveTo(x, pile.arc(x));
            c.quadraticCurveTo((x + x2) / 2, d * (0.5 + rand() * 0.5), x2, pile.arc(x2));
          }
          c.stroke();
          const some = Math.max(1, Math.min(4, Math.round(pile.along / (d * 9))));
          for (let i = 0; i < some; i++) {
            const x = pile.along * (i + 0.25 + rand() * 0.5) / some;
            A.pumpkin(c, x, pile.arc(x) + d * 0.1, d * (1.05 + rand() * 0.5) * Math.max(0.6, pile.short), rand() < 0.7, true);
          }
        }
      }
    };
  }

  // ---- The blue day: icing with balls on it, balloons to pop, streamers from both sides ----------------

  function party(kit, look) {
    const flying = bits(kit);
    const growIn = growing(2.5);
    const blues = look.confetti.filter(function(color) { return color !== '#ffffff'; });
    let balloons = [];
    let waitBalloon = 0.5;
    let waitStreamers = 2.5;

    function ribbon(c, p) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.turn * 0.5);
      c.strokeStyle = p.color;
      c.lineWidth = p.r * 0.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-p.r * 2, 0);
      for (let i = 1; i <= 8; i++) c.lineTo(-p.r * 2 + i * p.r * 0.5, Math.sin(i * 1.5 + p.turn * 2) * p.r * 0.6);
      c.stroke();
      c.restore();
    }

    function rolling(c, p) {
      A.ball(c, p.x, p.y, p.r, p.color);
    }

    function streamers(side, many) {
      const view = kit.view();
      const fast = Math.sqrt(view.h) * 34;
      for (let i = 0; i < many; i++) {
        const a = between(0.95, 1.4);
        const v = fast * between(0.6, 1);
        flying.add({
          x: side > 0 ? -6 : view.w + 6, y: view.h * between(0.8, 0.98), vx: Math.cos(a) * v * side, vy: -Math.sin(a) * v, r: between(6, 11),
          color: pick(look.confetti), life: between(1.8, 3), pull: 420, drag: 0.9, bounce: 0.3, draw: i % 4 ? ribbon : rolling
        });
      }
    }

    // They go up behind the cards. Where a game covers the page they go up its two
    // edges instead, smaller and only a couple at a time.
    function newBalloon(label, front) {
      const view = kit.view();
      const edge = !front && !kit.hasBack;
      const r = Math.min(view.w, view.h) * (edge ? 0.028 : between(0.034, 0.056));
      const x = edge ? (Math.random() < 0.5 ? 0.02 : 0.98) : between(0.04, 0.96);
      return { x: view.w * x, y: view.h + r * between(1.5, front ? 8 : 2), r: r, label: label, color: pick(blues), vy: view.h * between(0.09, 0.15) * (front ? 2.6 : 1), wave: Math.random() * 6, front: front || edge };
    }

    function balloonX(b) {
      return b.x + Math.sin(b.wave) * b.r * 0.4;
    }

    function drawBalloon(c, b) {
      c.save();
      c.translate(balloonX(b), b.y);
      c.rotate(Math.sin(b.wave * 1.2) * 0.1);
      c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, b.r * 1.2);
      c.quadraticCurveTo(Math.sin(b.wave * 2) * b.r * 0.5, b.r * 2, Math.sin(b.wave * 1.4) * b.r * 0.3, b.r * 2.9);
      c.stroke();
      A.shape(c, [[-b.r * 0.17, b.r * 1.34], [b.r * 0.17, b.r * 1.34], [0, b.r * 1.1]], b.color);
      A.dot(c, 0, 0, b.r, b.color, b.r * 1.18);
      A.dot(c, -b.r * 0.4, -b.r * 0.55, b.r * 0.15, 'rgba(255, 255, 255, 0.75)', b.r * 0.26);
      A.count(c, b.label, 0, b.r * 0.06, b.r * 1.02, '#ffffff');
      c.restore();
    }

    function burst(b) {
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * TAU;
        const v = between(120, 280);
        flying.add({ x: balloonX(b), y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: between(3, 7), color: i % 4 ? b.color : '#ffffff', life: between(0.5, 1.1), pull: 420, bounce: 0.5, draw: i % 2 ? rolling : ribbon });
      }
    }

    return {
      fill: function() {
        balloons = [];
        for (let i = 0; i < (kit.hasBack ? 7 * kit.many() : 1); i++) {
          const b = newBalloon(15);
          b.y = kit.view().h * Math.random();
          balloons.push(b);
        }
      },
      step: function(dt) {
        flying.step(dt);
        waitBalloon -= dt;
        if (waitBalloon < 0) {
          waitBalloon = kit.hasBack ? between(0.9, 2) / kit.many() : between(5, 9);
          balloons.push(newBalloon(15));
        }
        waitStreamers -= dt;
        if (waitStreamers < 0) {
          waitStreamers = between(6, 10);
          streamers(Math.random() < 0.5 ? 1 : -1, 16 * kit.many());
        }
        balloons = balloons.filter(function(b) {
          b.y -= b.vy * dt;
          b.wave += dt * 1.5;
          return b.y > -b.r * 3;
        });
      },
      behind: function(c) { balloons.forEach(function(b) { if (!b.front) drawBalloon(c, b); }); },
      front: function(c) {
        balloons.forEach(function(b) { if (b.front) drawBalloon(c, b); });
        flying.draw(c);
      },
      touch: function(x, y) {
        balloons = balloons.filter(function(b) {
          if (Math.hypot(balloonX(b) - x, b.y - y) > b.r * 1.5) return true;
          burst(b);
          return false;
        });
      },
      // The balls on it jump, and a few get away.
      tapped: function(pile, x) {
        const at = kit.where(pile);
        pile.hop = 0.7;
        pile.tap = x - at.x - pile.inset;
        spots(pile, pile.deep * 3, function(point, y, size, _, i) {
          const delta = point - pile.tap;
          if (Math.abs(delta) > pile.deep * 7.5 || size < 0.5) return;
          const r = pile.deep * 0.42 * Math.max(0.55, pile.short) * size;
          flying.add({ x: at.x + pile.inset + point, y: at.y + y - r, vx: delta + between(-55, 55), vy: between(-420, -240), r: r, color: blues[i % blues.length], life: 2, pull: 900, bounce: 0.6, draw: rolling });
        });
      },
      // Something went right. When it is all fifteen, fifteen balloons go up as well.
      cheer: function(all) {
        [1, -1].forEach(function(side) { streamers(side, (all ? 46 : 14) * kit.many()); });
        if (all) for (let n = 1; n <= 15; n++) balloons.push(newBalloon(n, true));
      },
      edge: {
        deep: 1.15, up: 1.05, down: 1.6,
        grow: function(pile, dt) {
          const drips = growIn(pile, dt);
          if (!pile.hop) return drips;
          pile.hop = Math.max(0, pile.hop - dt);
          return true;
        },
        draw: function(c, pile, night) {
          const d = pile.deep;
          const many = Math.max(2, Math.round(pile.along / (d * 1.25)));
          const wide = pile.along / many;
          const rand = A.dice(Math.floor(pile.seed * 97) + 3);
          const icing = night ? '#5f9df2' : '#9fd2ff';
          c.fillStyle = icing;
          c.beginPath();
          c.moveTo(0, pile.arc(0));
          for (let x = 0; x <= pile.along; x += 4) c.lineTo(x, pile.arc(x) - d * 0.18);
          c.lineTo(pile.along, pile.arc(pile.along));
          for (let i = many - 1; i >= 0; i--) {
            const x = (i + 0.5) * wide;
            const low = pile.arc(x) + d * (0.35 + rand() * 1.05) * pop(pile.grown);
            const top = pile.arc(Math.max(1, i * wide)) + d * 0.16;
            c.lineTo(x + wide * 0.36, low - d * 0.1);
            c.quadraticCurveTo(x + wide * 0.3, low + d * 0.2, x, low + d * 0.2);
            c.quadraticCurveTo(x - wide * 0.3, low + d * 0.2, x - wide * 0.36, low - d * 0.1);
            c.quadraticCurveTo(x - wide * 0.42, top, i * wide, top);
          }
          c.closePath();
          c.fill();
          A.line(c, Array.from({ length: 12 }, function(_, i) { const x = pile.along * (0.03 + i / 11 * 0.94); return [x, pile.arc(x) + d * 0.04]; }), 'rgba(255, 255, 255, 0.6)', d * 0.12);
          const r = d * 0.42 * Math.max(0.55, pile.short);
          spots(pile, d * 3, function(x, y, size, _, i) {
            const age = pile.hop ? 0.7 - pile.hop - Math.abs(x - pile.tap) / 800 : 0;
            const hop = age > 0 ? Math.abs(Math.sin(age * 12)) * pile.hop * d * 0.55 : 0;
            A.ball(c, x, y - d * 0.1 - r * size - hop, r * size, blues[i % blues.length]);
          });
        }
      }
    };
  }

  return { drift: drift, blooms: blooms, harvest: harvest, hearts: hearts, gold: gold, spring: spring, rockets: rockets, haunting: haunting, party: party };
})();
