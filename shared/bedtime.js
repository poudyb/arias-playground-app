const BEDTIME_KEY = 'ariaPortalBedtime';
const BEDTIME_FRIENDS = ['pig', 'rabbit', 'cat', 'dog', 'sheep', 'bear', 'fox', 'mouse', 'cow', 'penguin', 'monkey', 'elephant'];
const BEDTIME_CAPS = [['#7986cb', '#ffffff'], ['#4db6ac', '#fff59d'], ['#f06292', '#ffffff']];
const BEDTIME_QUILT = ['#f48fb1', '#90caf9', '#ffe082', '#a5d6a7'];
const BEDTIME_HEADS_UP_MS = 60 * 1000;
const BEDTIME_EVENING = [18, 5];
const BEDTIME_HUSH_LINE = 'Shh!';
const BEDTIME_CARD_AT = 5;
const BEDTIME_HUSH_REST_S = 30;
const BEDTIME_STIR_S = 1.1;
const BEDTIME_IDLE_FREEZE_S = 90;
const BEDTIME_PEEK_S = 4;
const BEDTIME_GRIN_S = 0.9;
const BEDTIME_ROOM = { width: 1000, height: 760 };
const BEDTIME_SMALLEST_SCALE = 0.15;

function bedtimeLines(endsAt) {
  const hour = new Date(endsAt).getHours();
  return hour >= BEDTIME_EVENING[0] || hour < BEDTIME_EVENING[1]
    ? { headsUp: 'Almost bedtime!', goodbye: 'Sweet dreams!' }
    : { headsUp: 'Almost all done!', goodbye: 'All done! Bye-bye!' };
}

function bedtimeFriends(seed) {
  let s = Math.abs(Math.floor(seed)) % 2147483646 + 1;
  function next() {
    s = s * 16807 % 2147483647;
    return (s - 1) / 2147483646;
  }
  const pool = BEDTIME_FRIENDS.slice();
  const picked = [];
  while (picked.length < 3) picked.push(pool.splice(Math.floor(next() * pool.length), 1)[0]);
  return picked.map(function (key, i) { return { key: key, baby: i === 1 }; });
}

function bedtimeNotes(storage, endsAt) {
  try {
    const notes = JSON.parse(storage.getItem(BEDTIME_KEY));
    if (notes && notes.endsAt === endsAt) return notes;
  } catch (_) {}
  return { endsAt: endsAt };
}

function noteBedtime(storage, endsAt, what) {
  const notes = bedtimeNotes(storage, endsAt);
  notes[what] = true;
  try {
    storage.setItem(BEDTIME_KEY, JSON.stringify(notes));
  } catch (_) {}
}

function bedtimeNeedsHeadsUp(notes, deadline, left) {
  return deadline.limitMinutes > 1 && left > 0 && left <= BEDTIME_HEADS_UP_MS && !notes.warned;
}

function bedtimeStage(width, height, card) {
  const whole = { x: 0, y: 0, w: width, h: height };
  if (!card) return whole;
  const beside = { x: 0, y: 0, w: card.left - 12, h: height };
  const above = { x: 0, y: 0, w: width, h: card.top - 12 };
  const stage = card.left * height > card.top * width ? beside : above;
  return bedtimeScale(stage) < BEDTIME_SMALLEST_SCALE ? whole : stage;
}

function bedtimeScale(stage) {
  return Math.min(stage.w / BEDTIME_ROOM.width, stage.h / BEDTIME_ROOM.height) * 0.94;
}

function bedtimeEase(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function bedtimeBetween(t, from, to) {
  return bedtimeEase((t - from) / (to - from));
}

function bedtimeNightcap(color, trim) {
  return function (c) {
    c.save();
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-0.5, 0.02);
    c.bezierCurveTo(-0.46, -0.5, -0.12, -0.9, 0.28, -0.92);
    c.bezierCurveTo(0.62, -0.94, 0.84, -0.7, 0.88, -0.4);
    c.bezierCurveTo(0.74, -0.56, 0.58, -0.58, 0.44, -0.5);
    c.bezierCurveTo(0.5, -0.32, 0.52, -0.16, 0.5, 0.02);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = trim;
    c.globalAlpha = 0.55;
    c.lineWidth = 0.09;
    [-0.62, -0.38, -0.14].forEach(function (y) {
      c.beginPath();
      c.moveTo(-0.7, y + 0.3);
      c.lineTo(1, y - 0.3);
      c.stroke();
    });
    c.restore();
    c.strokeStyle = mixHexColors(color, '#000000', 0.4);
    c.lineWidth = 0.045;
    c.stroke();
    c.beginPath();
    c.roundRect(-0.56, -0.08, 1.12, 0.2, 0.1);
    c.fillStyle = trim;
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0.88, -0.36, 0.13, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.restore();
  };
}

function bedtimeMoon(radius, sky) {
  const size = Math.ceil(radius * 2 + 4);
  const moon = document.createElement('canvas');
  moon.width = moon.height = size;
  const c = moon.getContext('2d');
  c.fillStyle = '#fff6c7';
  c.beginPath();
  c.arc(size / 2, size / 2, radius, 0, Math.PI * 2);
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = sky;
  c.beginPath();
  c.arc(size / 2 + radius * 0.5, size / 2 - radius * 0.22, radius * 0.86, 0, Math.PI * 2);
  c.fill();
  return moon;
}

function createBedtime() {
  const nightQueryForBed = window.matchMedia('(prefers-color-scheme: dark)');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const letters = getComputedStyle(document.documentElement).getPropertyValue('--font-letters') || 'sans-serif';
  const W = BEDTIME_ROOM.width;
  const H = BEDTIME_ROOM.height;
  const FLOOR = 640;
  const BASE = 610;
  const SPOTS = [355, 500, 645];
  const RESTING_TILT = [0.2, -0.04, -0.22];
  let scene = null;
  let peeking = null;

  function palette() {
    return nightQueryForBed.matches ? {
      night: true, wallTop: '#232a5e', wallBottom: '#33306e', dots: 'rgba(255, 253, 231, 0.18)', floor: '#3c3164', board: '#2a2350',
      rug: '#5b4d93', wood: '#8d6e63', woodDark: '#5d4037', skyTop: '#0e1438', skyBottom: '#28306e', curtain: '#7e57c2',
      dim: 'rgba(8, 10, 38, ', dimMost: 0.38, zzz: '#e8eaf6'
    } : {
      night: false, wallTop: '#ffe8cc', wallBottom: '#fdd5ae', dots: 'rgba(255, 255, 255, 0.55)', floor: '#d9a477', board: '#b9835a',
      rug: '#f8bbd0', wood: '#a1887f', woodDark: '#6d4c41', skyTop: '#7cc8f8', skyBottom: '#d6efff', curtain: '#f48fb1',
      dim: 'rgba(90, 80, 160, ', dimMost: 0.18, zzz: '#5e4b9c'
    };
  }

  function friendsFor(endsAt) {
    return bedtimeFriends(endsAt).map(function (friend, i) {
      return {
        key: friend.key,
        baby: friend.baby,
        x: SPOTS[i],
        hat: SEASON.hat || bedtimeNightcap(BEDTIME_CAPS[i][0], BEDTIME_CAPS[i][1]),
        stirredAt: -Infinity
      };
    });
  }

  function layout(s) {
    const box = s.overlay.getBoundingClientRect();
    const card = s.card ? s.card.getBoundingClientRect() : null;
    const stage = bedtimeStage(box.width, box.height, card && card.width > 0 ? { left: card.left - box.left, top: card.top - box.top } : null);
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    s.canvas.width = Math.round(box.width * sharp);
    s.canvas.height = Math.round(box.height * sharp);
    s.width = box.width;
    s.height = box.height;
    s.sharp = sharp;
    const scale = bedtimeScale(stage);
    s.scale = scale;
    s.ox = stage.x + (stage.w - W * scale) / 2;
    s.oy = stage.y + (stage.h - H * scale) / 2;
    s.look = palette();
    s.back = paintRoom(s);
  }

  function inRoom(c, s, draw) {
    c.save();
    c.translate(s.ox, s.oy);
    c.scale(s.scale, s.scale);
    draw(c);
    c.restore();
  }

  function paintRoom(s) {
    const look = s.look;
    const back = document.createElement('canvas');
    back.width = s.canvas.width;
    back.height = s.canvas.height;
    const c = back.getContext('2d');
    c.scale(s.sharp, s.sharp);
    const floorY = s.oy + FLOOR * s.scale;
    const wall = c.createLinearGradient(0, 0, 0, floorY);
    wall.addColorStop(0, look.wallTop);
    wall.addColorStop(1, look.wallBottom);
    c.fillStyle = wall;
    c.fillRect(0, 0, s.width, floorY);
    c.fillStyle = look.dots;
    const step = 46 * s.scale;
    for (let y = s.oy % step - step; y < floorY; y += step) {
      for (let x = s.ox % step - step, row = Math.round(y / step); x < s.width; x += step) {
        c.beginPath();
        c.arc(x + (row % 2 ? step / 2 : 0), y, 2.6 * s.scale, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.fillStyle = look.floor;
    c.fillRect(0, floorY, s.width, s.height - floorY);
    c.fillStyle = look.board;
    c.fillRect(0, floorY - 6 * s.scale, s.width, 10 * s.scale);
    inRoom(c, s, function (c) {
      c.fillStyle = look.rug;
      c.beginPath();
      c.ellipse(500, 700, 420, 46, 0, 0, Math.PI * 2);
      c.fill();
      paintWindow(c, look);
      paintNightstand(c, look);
      paintBedBack(c, look);
    });
    return back;
  }

  function paintWindow(c, look) {
    const x = 655;
    const y = 52;
    const w = 245;
    const h = 185;
    const sky = c.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, look.skyTop);
    sky.addColorStop(1, look.skyBottom);
    c.fillStyle = sky;
    c.fillRect(x, y, w, h);
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    if (look.night) {
      c.fillStyle = '#fffde7';
      [[0.12, 0.2], [0.3, 0.62], [0.46, 0.18], [0.2, 0.84], [0.58, 0.74], [0.88, 0.86], [0.92, 0.2], [0.38, 0.4]].forEach(function (p, i) {
        c.globalAlpha = 0.55 + (i % 3) * 0.2;
        c.beginPath();
        c.arc(x + p[0] * w, y + p[1] * h, 1.6 + (i % 2), 0, Math.PI * 2);
        c.fill();
      });
      c.globalAlpha = 1;
      const glow = c.createRadialGradient(x + w * 0.72, y + h * 0.36, 8, x + w * 0.72, y + h * 0.36, 80);
      glow.addColorStop(0, 'rgba(255, 248, 200, 0.35)');
      glow.addColorStop(1, 'rgba(255, 248, 200, 0)');
      c.fillStyle = glow;
      c.fillRect(x, y, w, h);
      const moon = bedtimeMoon(30, look.skyTop);
      c.drawImage(moon, x + w * 0.72 - moon.width / 2, y + h * 0.36 - moon.height / 2);
    } else {
      const sun = c.createRadialGradient(x + w * 0.76, y + h * 0.3, 4, x + w * 0.76, y + h * 0.3, 70);
      sun.addColorStop(0, 'rgba(255, 241, 118, 1)');
      sun.addColorStop(0.45, 'rgba(255, 224, 102, 0.9)');
      sun.addColorStop(1, 'rgba(255, 224, 102, 0)');
      c.fillStyle = sun;
      c.fillRect(x, y, w, h);
      drawCloud(c, x + w * 0.3, y + h * 0.52, 22, '#ffffff');
      drawCloud(c, x + w * 0.66, y + h * 0.8, 16, '#ffffff');
    }
    c.restore();
    c.strokeStyle = look.night ? '#a59bd0' : '#ffffff';
    c.lineWidth = 12;
    c.strokeRect(x, y, w, h);
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(x + w / 2, y);
    c.lineTo(x + w / 2, y + h);
    c.moveTo(x, y + h / 2);
    c.lineTo(x + w, y + h / 2);
    c.stroke();
    c.fillStyle = look.night ? '#a59bd0' : '#ffffff';
    c.beginPath();
    c.roundRect(x - 18, y + h + 2, w + 36, 14, 5);
    c.fill();
  }

  function paintNightstand(c, look) {
    c.fillStyle = look.wood;
    c.beginPath();
    c.roundRect(60, 500, 130, 140, 10);
    c.fill();
    c.fillStyle = look.woodDark;
    c.beginPath();
    c.roundRect(52, 492, 146, 18, 8);
    c.fill();
    c.strokeStyle = look.woodDark;
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(76, 534, 98, 46, 8);
    c.stroke();
    c.fillStyle = look.woodDark;
    c.beginPath();
    c.arc(125, 557, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#b0bec5';
    c.beginPath();
    c.roundRect(105, 480, 40, 14, 6);
    c.fill();
    c.fillRect(121, 420, 8, 62);
  }

  function paintBedBack(c, look) {
    c.fillStyle = look.wood;
    c.beginPath();
    c.moveTo(226, 600);
    c.lineTo(226, 330);
    c.quadraticCurveTo(500, 236, 774, 330);
    c.lineTo(774, 600);
    c.closePath();
    c.fill();
    c.strokeStyle = look.woodDark;
    c.lineWidth = 5;
    c.stroke();
    c.fillStyle = look.woodDark;
    [[210, 300], [790, 300]].forEach(function (post) {
      c.beginPath();
      c.roundRect(post[0] - 16, post[1], 32, 340, 12);
      c.fill();
      c.beginPath();
      c.arc(post[0], post[1] - 4, 20, 0, Math.PI * 2);
      c.fill();
    });
    c.fillStyle = '#fffaf0';
    c.strokeStyle = '#e6dccb';
    c.lineWidth = 3;
    [[250, 248], [502, 248]].forEach(function (pillow) {
      c.beginPath();
      c.roundRect(pillow[0], 436, pillow[1], 110, 40);
      c.fill();
      c.stroke();
    });
  }

  function paintLamp(c, glow) {
    const light = c.createRadialGradient(125, 400, 10, 125, 400, 300);
    light.addColorStop(0, 'rgba(255, 214, 130, ' + 0.6 * glow + ')');
    light.addColorStop(1, 'rgba(255, 214, 130, 0)');
    c.fillStyle = light;
    c.beginPath();
    c.arc(125, 400, 300, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = mixHexColors('#c99a5a', '#ffd180', 0.3 + glow * 0.7);
    c.beginPath();
    c.moveTo(82, 428);
    c.lineTo(168, 428);
    c.lineTo(150, 364);
    c.lineTo(100, 364);
    c.closePath();
    c.fill();
  }

  function paintCurtains(c, look, closed) {
    const x = 655;
    const y = 52;
    const w = 245;
    const h = 185;
    const reach = w * (0.16 + closed * 0.34);
    c.fillStyle = look.woodDark;
    c.fillRect(x - 34, y - 26, w + 68, 9);
    [-1, 1].forEach(function (side) {
      const edge = side < 0 ? x - 26 : x + w + 26;
      const inner = side < 0 ? x + reach : x + w - reach;
      c.fillStyle = look.curtain;
      c.beginPath();
      c.moveTo(edge, y - 22);
      c.lineTo(inner, y - 22);
      c.quadraticCurveTo(inner - side * 10 * (1 - closed), y + h * 0.6, inner + side * 6, y + h + 20);
      c.lineTo(edge, y + h + 26);
      c.closePath();
      c.fill();
      c.strokeStyle = mixHexColors(look.curtain, '#000000', 0.2);
      c.lineWidth = 3;
      for (let k = 1; k < 3; k++) {
        const fold = edge + (inner - edge) * k / 3;
        c.beginPath();
        c.moveTo(fold, y - 18);
        c.lineTo(fold + side * 4, y + h + 18);
        c.stroke();
      }
    });
  }

  function paintQuilt(c, top) {
    const left = 200;
    const width = 600;
    const bottom = 668;
    c.save();
    c.beginPath();
    c.roundRect(left, top, width, bottom - top, [30, 30, 12, 12]);
    c.clip();
    const cell = width / 8;
    for (let col = 0; col < 8; col++) {
      for (let row = 0; top + 30 + row * cell < bottom; row++) {
        c.fillStyle = BEDTIME_QUILT[(col + row) % 4];
        c.fillRect(left + col * cell, top + 30 + row * cell, cell + 1, cell + 1);
      }
    }
    c.fillStyle = '#fffaf0';
    c.fillRect(left, top, width, 32);
    c.restore();
    c.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    c.lineWidth = 2.5;
    c.setLineDash([7, 7]);
    c.beginPath();
    c.roundRect(left + 10, top + 40, width - 20, bottom - top - 50, 18);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = '#e6dccb';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(left + 16, top + 31);
    c.lineTo(left + width - 16, top + 31);
    c.stroke();
  }

  function poseAt(friend, i, t, s) {
    const pose = { t: t, step: i * 2.1, walk: 0, look: [0, 0.2], mouth: 0, eyes: 'sleep', blink: false, arms: 0, tilt: RESTING_TILT[i], belly: 0.2, held: 0, hat: friend.hat };
    const breathe = Math.sin(t * 1.3 + i * 1.7);
    const show = s.show ? t : Infinity;
    const yawnAt = 1 + i * 0.5;
    const shutAt = 3.6 + i * 0.3;
    if (show < shutAt) {
      const yawn = Math.sin(Math.PI * Math.min(1, Math.max(0, (show - yawnAt) / 1.1)));
      pose.eyes = yawn > 0.35 ? 'sleep' : 'open';
      pose.blink = show > yawnAt + 1.1 && (show * 2.2 + i) % 1 < 0.28;
      pose.mouth = yawn;
      pose.arms = yawn * 0.85;
      pose.tilt = (i - 1) * 0.06 - yawn * 0.12;
      pose.look = [(1 - i) * 0.3, 0];
    } else {
      const settle = bedtimeBetween(show, shutAt, shutAt + 0.7);
      pose.tilt = (i - 1) * 0.06 + (RESTING_TILT[i] - (i - 1) * 0.06) * settle + breathe * 0.025;
    }
    const stir = (t - friend.stirredAt) / BEDTIME_STIR_S;
    if (stir >= 0 && stir < 1) {
      pose.eyes = stir < 0.3 ? 'open' : 'happy';
      pose.mouth = Math.sin(Math.PI * stir) * 0.15;
      pose.tilt *= 1 - Math.sin(Math.PI * stir) * 0.7;
      pose.look = [(s.tapX - friend.x) / 300, -0.2];
    }
    return pose;
  }

  function paintFriend(c, friend, i, t, s) {
    const lift = s.show && t < 3.6 ? 0 : Math.sin(t * 1.3 + i * 1.7) * 1.5;
    c.save();
    c.translate(friend.x, BASE + lift);
    c.scale(1.75, 1.75);
    drawCritter(c, friend.key, poseAt(friend, i, t, s), friend.baby);
    c.restore();
  }

  function paintZzz(c, friend, i, t, since, look) {
    if (t < since) return;
    c.fillStyle = look.zzz;
    c.textAlign = 'center';
    for (let k = 0; k < 3; k++) {
      const age = t - since - k * 0.9 - i * 0.6;
      if (age < 0) continue;
      const p = age / 2.7 % 1;
      c.globalAlpha = Math.min(1, p * 5) * (1 - p);
      c.font = '700 ' + (16 + p * 22) + 'px ' + letters;
      c.fillText('z', friend.x + 58 + p * 36 + Math.sin(age * 2.4) * 6, BASE - 232 - p * 100);
    }
    c.globalAlpha = 1;
  }

  function paint(s, t) {
    const c = s.ctx;
    const look = s.look;
    const show = s.show ? t : Infinity;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(s.back, 0, 0);
    c.scale(s.sharp, s.sharp);
    inRoom(c, s, function (c) {
      if (!look.night) paintCurtains(c, look, bedtimeBetween(show, 3.4, 4.8));
      s.friends.forEach(function (friend, i) { paintFriend(c, friend, i, t, s); });
      const breathe = s.show && t < 4.6 ? 0 : Math.sin(t * 1.3) * 2;
      paintQuilt(c, 576 - bedtimeBetween(show, 2.6, 3.7) * 46 + breathe);
    });
    const dim = bedtimeBetween(show, 3.8, 4.9);
    c.fillStyle = look.dim + look.dimMost * dim + ')';
    c.fillRect(0, 0, s.width, s.height);
    inRoom(c, s, function (c) {
      paintLamp(c, 1 - dim * 0.45);
      const asleepFrom = s.show ? 4.6 : -10;
      s.friends.forEach(function (friend, i) { paintZzz(c, friend, i, t, asleepFrom, look); });
    });
  }

  function frame(now) {
    const s = scene;
    if (!s) return;
    const t = (now - s.start) / 1000;
    paint(s, t);
    s.frameId = null;
    const winding = s.show && t < BEDTIME_CARD_AT;
    const stirring = s.friends.some(function (friend) { return t - friend.stirredAt < BEDTIME_STIR_S; });
    const breathing = !still && t - s.touchedAt < BEDTIME_IDLE_FREEZE_S;
    if (winding || stirring || breathing) s.frameId = requestAnimationFrame(frame);
  }

  function wakeLoop(s) {
    if (s.frameId == null) s.frameId = requestAnimationFrame(frame);
  }

  function stir(event) {
    const s = scene;
    if (!s || event.target !== s.canvas) return;
    const t = (performance.now() - s.start) / 1000;
    if (s.show && t < BEDTIME_CARD_AT) return;
    const box = s.canvas.getBoundingClientRect();
    const x = (event.clientX - box.left - s.ox) / s.scale;
    s.tapX = x;
    let nearest = s.friends[0];
    s.friends.forEach(function (friend) {
      if (Math.abs(friend.x - x) < Math.abs(nearest.x - x)) nearest = friend;
    });
    if (t - nearest.stirredAt < BEDTIME_STIR_S) return;
    nearest.stirredAt = t;
    s.touchedAt = t;
    if (t - s.hushedAt > BEDTIME_HUSH_REST_S) {
      s.hushedAt = t;
      speakText(BEDTIME_HUSH_LINE);
    }
    wakeLoop(s);
  }

  function relayout() {
    if (!scene) return;
    layout(scene);
    paint(scene, (performance.now() - scene.start) / 1000);
  }

  function offerCountdown(card) {
    const isOn = (document.documentElement.getAttribute('data-specials') || '').split(' ').includes('countdown');
    if (!card || !isOn || card.querySelector('.bedtime-special')) return;
    const link = document.createElement('a');
    link.className = 'bedtime-special';
    link.href = 'countdown.html';
    link.textContent = '🎆 Countdown! 🎇';
    card.querySelector('.grown-ups-btn').before(link);
  }

  function tuckIn(overlay, endsAt) {
    if (scene && scene.overlay === overlay) return;
    const notes = bedtimeNotes(window.localStorage, endsAt);
    const firstTime = !notes.tucked;
    const show = firstTime && !still;
    noteBedtime(window.localStorage, endsAt, 'tucked');
    const canvas = document.createElement('canvas');
    canvas.className = 'bedtime';
    canvas.setAttribute('aria-hidden', 'true');
    overlay.prepend(canvas);
    overlay.classList.add('has-bedtime');
    const s = {
      overlay: overlay, canvas: canvas, ctx: canvas.getContext('2d'), card: overlay.querySelector('.session-end-card'),
      friends: friendsFor(endsAt), show: show, start: performance.now(), touchedAt: 0, hushedAt: -Infinity, tapX: 500, frameId: null
    };
    scene = s;
    if (show) overlay.classList.add('is-tucking-in');
    offerCountdown(s.card);
    layout(s);
    overlay.style.setProperty('--bedtime-floor', s.look.floor);
    if (show) setTimeout(function () { overlay.classList.remove('is-tucking-in'); }, BEDTIME_CARD_AT * 1000);
    if (firstTime && speechUnlocked) {
      setTimeout(function () { speakText(bedtimeLines(endsAt).goodbye, { queue: true }); }, 3600);
    }
    s.resizer = new ResizeObserver(relayout);
    s.resizer.observe(overlay);
    if (s.card) s.resizer.observe(s.card);
    canvas.addEventListener('pointerdown', stir);
    wakeLoop(s);
  }

  function wake() {
    if (!scene) return;
    if (scene.frameId != null) cancelAnimationFrame(scene.frameId);
    scene.resizer.disconnect();
    scene.overlay.classList.remove('has-bedtime', 'is-tucking-in');
    scene.canvas.remove();
    scene = null;
  }

  function headsUp(deadline) {
    const left = deadline.endsAt - Date.now();
    if (peeking || !bedtimeNeedsHeadsUp(bedtimeNotes(window.localStorage, deadline.endsAt), deadline, left)) return;
    noteBedtime(window.localStorage, deadline.endsAt, 'warned');
    const friend = friendsFor(deadline.endsAt)[0];
    const line = bedtimeLines(deadline.endsAt).headsUp;
    const canvas = document.createElement('canvas');
    canvas.className = 'bedtime-peek';
    canvas.setAttribute('aria-hidden', 'true');
    const size = 180;
    const sharp = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = size * sharp;
    document.body.appendChild(canvas);
    const c = canvas.getContext('2d');
    const start = performance.now();
    let grinAt = -Infinity;
    peeking = canvas;
    canvas.addEventListener('pointerdown', function(event) {
      event.preventDefault();
      grinAt = (performance.now() - start) / 1000;
      speakText(line);
    });
    setTimeout(function () { speakText(line, { queue: true }); }, 700);
    function draw(now) {
      const t = (now - start) / 1000;
      if (t > BEDTIME_PEEK_S) {
        canvas.remove();
        peeking = null;
        return;
      }
      const rise = bedtimeBetween(t, 0, 0.6) - bedtimeBetween(t, BEDTIME_PEEK_S - 0.6, BEDTIME_PEEK_S);
      const grin = t - grinAt < BEDTIME_GRIN_S ? Math.sin(Math.PI * (t - grinAt) / BEDTIME_GRIN_S) : 0;
      const yawn = grin ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 1) / 1.3)));
      const eyes = grin ? 'happy' : yawn > 0.35 ? 'sleep' : 'open';
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.scale(sharp, sharp);
      c.translate(size / 2, size + 150 - rise * 135);
      c.scale(1.5, 1.5);
      drawCritter(c, friend.key, {
        t: t, step: 0, walk: 0, look: [-0.4, -0.2], mouth: Math.max(yawn, grin * 0.3), eyes: eyes, blink: !grin && t > 2.5 && t % 0.8 < 0.25,
        arms: Math.max(yawn * 0.9, grin * 0.6), tilt: -0.15 - yawn * 0.1 + grin * 0.15, belly: 0.2, held: 0, hat: friend.hat
      }, friend.baby);
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  return { tuckIn: tuckIn, wake: wake, headsUp: headsUp };
}

const BEDTIME = typeof document === 'undefined' ? null : createBedtime();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { bedtimeLines, bedtimeFriends, bedtimeNotes, noteBedtime, bedtimeNeedsHeadsUp, bedtimeStage, bedtimeScale, BEDTIME_FRIENDS, BEDTIME_HEADS_UP_MS };
}
