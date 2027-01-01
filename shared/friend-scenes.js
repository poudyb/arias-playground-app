// The homes and the food of Animal Friends.
//
// drawFriendHome(ctx, key, look, draw) draws one home standing on (0, 0) in a box
// 100 wide and 100 tall. `look` is { t, open, night }: a clock, how far its door
// (or its leaves, or its water) has opened for someone, and how dark it is.
// `draw(slot)` is called where whoever lives there has to be drawn, so that the
// front of the home comes out on top of them.
//
// FRIEND_SLOTS are the places in each home, [x, y, size, cut]: feet at (x, y), and
// nothing shows below `cut` (they sit in water, in a hole or in a nest).
const FRIEND_SLOTS = {
  ice: [[-27, -13, 0.42], [-1, -5, 0.42], [27, -10, 0.36]],
  tree: [[-27, -48, 0.36, -51], [27, -52, 0.36], [0, -21, 0.3, -22]],
  jungle: [[-19, -9, 0.45], [21, -10, 0.45], [1, -3, 0.38]],
  barn: [[0, -7, 0.44], [-34, -5, 0.4], [34, -5, 0.4]],
  burrow: [[-17, -7, 0.42, -13], [19, -9, 0.4, -14], [1, -1, 0.34]],
  house: [[-13, -6, 0.42], [19, -14, 0.36, -17], [38, -4, 0.36]],
  pond: [[-21, -13, 0.4, -17], [21, -15, 0.4, -19], [1, -5, 0.38, -9]],
  sea: [[-23, -15, 0.44, -21], [21, -18, 0.42, -23], [0, -5, 0.4, -10]]
};

const drawFriendHome = (function() {
  let c = null;
  let line = '#5d4037';

  function trace(d) {
    c.beginPath();
    c.moveTo(d[0], d[1]);
    for (let i = 2; i < d.length; i += 4) c.quadraticCurveTo(d[i], d[i + 1], d[i + 2], d[i + 3]);
  }

  function poly(points, fill, wide) {
    c.beginPath();
    points.forEach(function(p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
    c.closePath();
    finish(fill, wide);
  }

  function finish(fill, wide) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (wide !== 0) {
      c.strokeStyle = line;
      c.lineWidth = wide || 1.3;
      c.stroke();
    }
  }

  function oval(x, y, rx, ry, fill, wide, turn) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn || 0, 0, Math.PI * 2);
    finish(fill, wide === undefined ? 0 : wide);
  }

  function curve(d, color, wide) {
    trace(d);
    c.strokeStyle = color;
    c.lineWidth = wide;
    c.stroke();
  }

  function box(x, y, w, h, fill, wide) {
    c.beginPath();
    c.rect(x, y, w, h);
    finish(fill, wide);
  }

  function dim(color, look) {
    return look.night > 0 ? mixHexColors(color, '#16224f', look.night * 0.62) : color;
  }

  function lamp(dark, look) {
    return look.night > 0 ? mixHexColors(dark, '#ffd54f', look.night) : dark;
  }

  // A leaf on its stalk, for the jungle and the reeds.
  function leaf(x, y, long, wide, turn, fill) {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    trace([0, 0, -wide, -long * 0.45, 0, -long, wide, -long * 0.45, 0, 0]);
    finish(fill);
    curve([0, -2, 0, -long * 0.4, 0, -long * 0.86], 'rgba(0, 0, 0, 0.18)', 0.9);
    c.restore();
  }

  function ripples(y, wide, t, color) {
    c.strokeStyle = color;
    c.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const x = Math.sin(t * 0.8 + i * 2.1) * wide * 0.25 + (i - 1) * wide * 0.62;
      c.beginPath();
      c.moveTo(x - 6, y + i % 2 * 5);
      c.quadraticCurveTo(x - 3, y - 2.4 + i % 2 * 5, x, y + i % 2 * 5);
      c.quadraticCurveTo(x + 3, y + 2.4 + i % 2 * 5, x + 6, y + i % 2 * 5);
      c.stroke();
    }
  }

  const HOMES = {
    ice: function(look, draw) {
      line = dim('#7fa6bd', look);
      poly([[-52, -14], [-41, -62], [-33, -48], [-22, -80], [-6, -20]], dim('#cdeafa', look));
      poly([[-41, -62], [-33, -48], [-36, -30], [-46, -34]], dim('#ffffff', look), 0);
      poly([[-22, -80], [-13, -48], [-22, -40], [-28, -60]], dim('#ffffff', look), 0);
      oval(0, -10, 53, 15, dim('#ffffff', look), 1.3);
      // The igloo, with a lamp inside at night.
      c.beginPath();
      c.moveTo(-1, -14);
      c.bezierCurveTo(-2, -60, 50, -60, 50, -14);
      c.closePath();
      finish(dim('#eef8fe', look));
      [-25, -36].forEach(function(y, i) { curve([2 + i * 5, y, 24, y - 4, 47 - i * 5, y], line, 1); });
      [[14, -14, 13, -25], [36, -14, 37, -25], [24, -27, 24, -37], [10, -27, 12, -36], [39, -27, 37, -36]].forEach(function(b) { curve([b[0], b[1], b[0], b[1], b[2], b[3]], line, 1); });
      c.beginPath();
      c.arc(27, -12, 13 + look.open * 1.5, Math.PI, 0);
      c.closePath();
      finish(lamp('#4b7a96', look));
      oval(-16, -7, 13, 3.4, dim('#d8eef9', look));
      draw(2);
      draw(0);
      draw(1);
      for (let i = 0; i < 7; i++) {
        const f = (look.t * 0.14 + i * 0.37) % 1;
        oval(-44 + (i * 37 % 90) + Math.sin(look.t + i) * 3, -88 + f * 82, 1.3, 1.3, '#ffffff');
      }
    },
    tree: function(look, draw) {
      line = dim('#4c3018', look);
      oval(0, -4, 34, 8, dim('#6fae45', look));
      c.beginPath();
      c.moveTo(-17, -3);
      c.quadraticCurveTo(-10, -30, -13, -56);
      c.lineTo(13, -56);
      c.quadraticCurveTo(10, -30, 17, -3);
      c.quadraticCurveTo(0, -8, -17, -3);
      finish(dim('#9a6a3c', look));
      const rustle = Math.sin(look.t * 9) * look.open * 1.5;
      line = dim('#2f6a22', look);
      const green = dim('#5cb045', look);
      const crown = [[-30, -62, 21], [30, -62, 21], [-17, -80, 19], [18, -80, 19], [0, -88, 17], [0, -66, 25]];
      crown.forEach(function(b) { oval(b[0] + rustle, b[1], b[2], b[2] * 0.92, green, 2.6); });
      crown.forEach(function(b) { oval(b[0] + rustle, b[1], b[2] - 0.8, b[2] * 0.92 - 0.8, green); });
      [[-26, -74], [8, -92], [30, -72], [-6, -78], [16, -64]].forEach(function(p) { oval(p[0] + rustle, p[1], 6, 3.4, dim('#7ccc60', look), 0, -0.4); });
      line = dim('#4c3018', look);
      // The owl's window.
      oval(0, -31, 9.5, 10.5, lamp('#4a2d14', look), 1.6);
      draw(2);
      curve([-9, -44, -26, -44, -42, -51], line, 7);
      curve([-9, -44, -26, -44, -42, -51], dim('#9a6a3c', look), 4.4);
      curve([9, -46, 26, -48, 42, -56], line, 7);
      curve([9, -46, 26, -48, 42, -56], dim('#9a6a3c', look), 4.4);
      draw(0);
      draw(1);
      // The nest goes in front of who sits in it.
      trace([-43, -56, -40, -42, -27, -42, -14, -42, -11, -56, -27, -49, -43, -56]);
      finish(dim('#c99a55', look));
      [[-37, -51, -30, -46], [-30, -50, -22, -45], [-23, -46, -16, -51], [-34, -47, -26, -50]].forEach(function(s) { curve([s[0], s[1], s[0], s[1], s[2], s[3]], line, 0.9); });
    },
    jungle: function(look, draw) {
      line = dim('#1d5030', look);
      const part = look.open * 0.3;
      const sway = Math.sin(look.t * 1.1) * 0.04;
      oval(0, -6, 48, 12, dim('#4e9a4a', look));
      line = dim('#5b3a1c', look);
      [[-31, -0.1], [32, 0.12]].forEach(function(p, i) {
        trace([p[0] - 4, -6, p[0] - 5 + i * 4, -40, p[0] + p[1] * 60 - 2.4, -68, p[0] + p[1] * 60, -69, p[0] + p[1] * 60 + 2.4, -68, p[0] + 2 + i * 4, -40, p[0] + 4, -6]);
        finish(dim('#a9753f', look));
        [-18, -30, -42, -54].forEach(function(y) { curve([p[0] - 3.4 + p[1] * -y * 0.7, y, p[0] + p[1] * -y * 0.7, y + 2, p[0] + 3.4 + p[1] * -y * 0.7, y], line, 0.9); });
      });
      line = dim('#1d5030', look);
      [[-37, 0], [39, 1]].forEach(function(p) {
        [-1.9, -1.25, -0.55, 0.15, 0.85, 1.5, 2.1].forEach(function(a, k) { leaf(p[0], -68, 32, 8, a + sway * (k % 2 ? 1 : -1.4), dim(k % 2 ? '#43a55a' : '#63c06b', look)); });
      });
      [[-14, -0.35], [-4, 0.02], [8, 0.3], [18, 0.6], [-24, -0.7]].forEach(function(p, k) { leaf(p[0], -8, 52, 12, p[1] * (1 + part) + sway, dim(k % 2 ? '#2f8f4e' : '#3da35d', look)); });
      curve([-34, -70, 0, -40, 36, -70], dim('#2b7a3e', look), 2.2);
      [[-14, -58], [2, -55], [19, -60]].forEach(function(p, i) { oval(p[0], p[1] + 4, 3.8, 3.8, dim(['#ff6f91', '#ffd54f', '#ff8a50'][i], look), 1); });
      draw(0);
      draw(1);
      draw(2);
      [[-43, -0.55], [-35, 0.3], [35, -0.3], [43, 0.5]].forEach(function(p, k) { leaf(p[0], 0, 27, 9, p[1] * (1 + part * 2) - sway, dim(k % 2 ? '#58b85f' : '#43a55a', look)); });
    },
    barn: function(look, draw) {
      line = dim('#6d1f17', look);
      oval(0, -4, 50, 9, dim('#a8d468', look));
      // Silo.
      box(27, -60, 15, 54, dim('#cfd8dc', look));
      trace([26, -60, 27, -74, 34.5, -74, 42, -74, 43, -60]);
      finish(dim('#90a4ae', look));
      box(-29, -46, 58, 42, dim('#e0503f', look));
      [-19, -9, 9, 19].forEach(function(x) { curve([x, -45, x, -25, x, -5], dim('#c43f30', look), 1); });
      poly([[-34, -44], [-24, -64], [0, -78], [24, -64], [34, -44], [28, -44], [21, -60], [0, -71], [-21, -60], [-28, -44]], dim('#fff8ec', look));
      poly([[-28, -44], [-21, -60], [0, -71], [21, -60], [28, -44]], dim('#e0503f', look));
      oval(0, -56, 6.4, 6.4, lamp('#5a2018', look), 2);
      curve([-6, -56, 0, -56, 6, -56], dim('#fff8ec', look), 1.4);
      curve([0, -62, 0, -56, 0, -50], dim('#fff8ec', look), 1.4);
      box(-14, -38, 28, 34, lamp('#5a2018', look));
      if (look.night < 0.5) oval(0, -7, 13, 5, dim('#e8c04f', look));
      draw(0);
      // The doors swing out.
      [-1, 1].forEach(function(side) {
        const w = 13 - look.open * 3;
        c.save();
        c.translate(side * 14, 0);
        c.scale(side, 1);
        poly([[0, -38], [w, -40 - look.open * 2], [w, -2 + look.open], [0, -4]], dim('#f06a58', look));
        poly([[1.6, -36], [w - 1.6, -37.4], [w - 1.6, -4.4], [1.6, -6]], null, 1.1);
        curve([1.6, -36, 5, -20, w - 1.6, -4.4], dim('#fff8ec', look), 1.5);
        curve([w - 1.6, -37.4, 5, -20, 1.6, -6], dim('#fff8ec', look), 1.5);
        c.restore();
      });
      draw(1);
      draw(2);
    },
    burrow: function(look, draw) {
      line = dim('#4d6b22', look);
      trace([-52, -2, -46, -40, -16, -46, 8, -56, 30, -42, 50, -34, 52, -2, 0, 5, -52, -2]);
      finish(dim('#8ecb52', look));
      trace([-40, -20, -30, -38, -12, -40]);
      c.strokeStyle = dim('#a9dd6d', look);
      c.lineWidth = 3;
      c.stroke();
      [[-30, -40, '#ff8ab0'], [0, -50, '#ffd54f'], [31, -40, '#ffffff'], [-8, -46, '#b388ff'], [17, -49, '#ff8ab0']].forEach(function(f, i) {
        const lean = Math.sin(look.t * 1.6 + i) * 1.5;
        curve([f[0], f[1], f[0], f[1] - 5, f[0] + lean, f[1] - 9], line, 1.1);
        for (let k = 0; k < 5; k++) oval(f[0] + lean + Math.cos(k * 1.257) * 2.5, f[1] - 10 + Math.sin(k * 1.257) * 2.5, 2, 2, dim(f[2], look));
        oval(f[0] + lean, f[1] - 10, 1.5, 1.5, dim('#f39c12', look));
      });
      line = dim('#5d3a1a', look);
      [[-17, 15], [19, 13.5]].forEach(function(p) {
        c.beginPath();
        c.ellipse(p[0], -13, p[1] + look.open * 1.5, 17 + look.open * 1.5, 0, Math.PI, 0);
        c.closePath();
        finish(lamp('#4e2f14', look), 3.4);
      });
      draw(0);
      draw(1);
      [[-17, 17], [19, 15.5]].forEach(function(p) {
        trace([p[0] - p[1], -12, p[0] - p[1] * 0.4, -17, p[0], -13, p[0] + p[1] * 0.5, -17, p[0] + p[1], -12, p[0] + p[1] * 0.6, -4, p[0], -4, p[0] - p[1] * 0.7, -4, p[0] - p[1], -12]);
        finish(dim('#a8713c', look), 1.2);
      });
      draw(2);
      [[-42, -4], [44, -4], [-2, -6]].forEach(function(p) { [-3, 0, 3].forEach(function(x) { curve([p[0] + x, p[1], p[0] + x, p[1] - 4, p[0] + x * 1.8, p[1] - 7], dim('#5f9630', look), 1.5); }); });
    },
    house: function(look, draw) {
      line = dim('#6b4426', look);
      oval(2, -4, 50, 9, dim('#a8d468', look));
      box(17, -78, 10, 24, dim('#c96f4a', look));
      for (let i = 0; i < 3; i++) {
        const f = (look.t * 0.22 + i / 3) % 1;
        c.globalAlpha *= 1;
        oval(22 + Math.sin(look.t + i * 2) * 3 + f * 8, -80 - f * 22, 2.5 + f * 5, 2.5 + f * 5, 'rgba(255, 255, 255, ' + 0.75 * (1 - f) + ')');
      }
      box(-30, -44, 62, 40, dim('#fff1cf', look));
      trace([-39, -42, -20, -62, 1, -77, 22, -62, 41, -42, 1, -38, -39, -42]);
      finish(dim('#4f9fd8', look));
      [[-24, -50, 26, -50], [-13, -59, 15, -59]].forEach(function(r) { curve([r[0], r[1], 1, r[1] + 5, r[2], r[3]], dim('#3a82b8', look), 1.3); });
      // Door.
      box(-24, -37, 21, 33, lamp('#6b3f22', look));
      draw(0);
      c.save();
      c.translate(-24, 0);
      poly([[0, -37], [-9 - look.open * 3, -39], [-9 - look.open * 3, -1.4], [0, -4]], dim('#e2574c', look));
      oval(-7, -19, 1.2, 1.2, dim('#ffd54f', look));
      c.restore();
      // The window, with someone at the sill.
      box(8, -37, 21, 20, lamp('#7fc4e8', look));
      draw(1);
      trace([8, -37, 14, -33, 10, -23, 8, -22, 8, -37]);
      finish(dim('#ff9db5', look), 1);
      trace([29, -37, 23, -33, 27, -23, 29, -22, 29, -37]);
      finish(dim('#ff9db5', look), 1);
      box(6, -18, 25, 3.6, dim('#ffffff', look));
      [[9, '#ff6f91'], [15, '#ffd54f'], [21, '#ff6f91'], [27, '#b388ff']].forEach(function(f) { oval(f[0], -20, 2.6, 2.6, dim(f[1], look), 0.8); });
      draw(2);
    },
    pond: function(look, draw) {
      line = dim('#2f7d86', look);
      oval(0, -14, 52, 21, dim('#7cb84f', look));
      oval(0, -14, 47, 17.5, dim('#57c4e5', look), 1.6);
      oval(-6, -20, 32, 8, dim('#86d9f0', look));
      line = dim('#3f6b25', look);
      [[-42, -21, 0.1], [-37, -25, -0.05], [-46, -16, -0.15], [41, -22, 0.12], [46, -17, -0.06]].forEach(function(r, i) {
        const lean = r[2] + Math.sin(look.t * 1.3 + i) * 0.04;
        c.save();
        c.translate(r[0], r[1]);
        c.rotate(lean);
        curve([0, 0, 0, -14, 0, -30 - i % 3 * 6], line, 1.8);
        oval(0, -30 - i % 3 * 6, 2.6, 7, dim('#8d5a2b', look), 1);
        c.restore();
        leaf(r[0] + 2, r[1], 24, 4, lean + 0.35, dim('#6cb43f', look));
      });
      line = dim('#2c6e34', look);
      [[-24, -18], [22, -20], [0, -27]].forEach(function(p, i) { oval(p[0], p[1] + Math.sin(look.t * 1.4 + i) * 0.5, 13, 4.6, dim('#4fae58', look), 1.2); });
      draw(1);
      draw(0);
      draw(2);
      ripples(-9, 26, look.t, 'rgba(255, 255, 255, 0.8)');
      line = dim('#b03a6b', look);
      [-0.9, -0.3, 0.3, 0.9].forEach(function(a) { leaf(34, -7, 9, 3.6, a, dim('#ff9dc4', look)); });
    },
    sea: function(look, draw) {
      line = dim('#1d5f94', look);
      trace([-54, -4, -56, -38, -22, -42, 8, -46, 40, -42, 58, -36, 54, -4, 0, 8, -54, -4]);
      finish(dim('#f3dc9c', look), 0);
      trace([-49, -7, -50, -34, -20, -38, 8, -42, 38, -38, 52, -32, 49, -7, 0, 3, -49, -7]);
      finish(dim('#2f8fd6', look), 1.6);
      trace([-42, -26, -20, -36, 6, -35, 30, -35, 42, -27, 10, -30, -42, -26]);
      finish(dim('#5fb2ea', look), 0);
      // A little boat far out.
      const bob = Math.sin(look.t * 1.2) * 1.2;
      line = dim('#5d4037', look);
      poly([[-6, -38 + bob], [12, -38 + bob], [8, -33 + bob], [-3, -33 + bob]], dim('#e2574c', look), 1);
      poly([[3, -40 + bob], [3, -58 + bob], [13, -42 + bob]], dim('#ffffff', look), 1);
      draw(1);
      draw(0);
      draw(2);
      [[-13, 0], [-6, 1.8]].forEach(function(w, i) {
        c.beginPath();
        for (let x = -40 + i * 6; x <= 40 - i * 6; x += 2) c.lineTo(x, w[0] + 1 + Math.sin(x * 0.32 + look.t * (2 - i * 3.4)) * 1.5);
        c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        c.lineWidth = 1.7;
        c.stroke();
      });
      line = dim('#b5651d', look);
      c.save();
      c.translate(-45, -1);
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 - 0.3;
        c.lineTo(Math.cos(a) * (i % 2 ? 2.4 : 5.4), Math.sin(a) * (i % 2 ? 2.4 : 5.4));
      }
      c.closePath();
      finish(dim('#ff9d5c', look), 1);
      c.restore();
    }
  };

  return function(ctx, key, look, draw) {
    c = ctx;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    HOMES[key](look, function(slot) {
      const was = line;
      c.save();
      draw(slot);
      c.restore();
      c = ctx;
      line = was;
    });
    c.restore();
  };
})();

// Food in a box 100 across, around (0, 0), with `bites` (0 to 1) of it gone.
const drawFriendFood = (function() {
  let c = null;

  function trace(d, fill, line, wide) {
    c.beginPath();
    c.moveTo(d[0], d[1]);
    for (let i = 2; i < d.length; i += 4) c.quadraticCurveTo(d[i], d[i + 1], d[i + 2], d[i + 3]);
    c.closePath();
    finish(fill, line, wide);
  }

  function finish(fill, line, wide) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (line) {
      c.strokeStyle = line;
      c.lineWidth = wide || 3.4;
      c.stroke();
    }
  }

  function oval(x, y, rx, ry, fill, line, turn, wide) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn || 0, 0, Math.PI * 2);
    finish(fill, line, wide);
  }

  function curve(d, color, wide) {
    c.beginPath();
    c.moveTo(d[0], d[1]);
    for (let i = 2; i < d.length; i += 4) c.quadraticCurveTo(d[i], d[i + 1], d[i + 2], d[i + 3]);
    c.strokeStyle = color;
    c.lineWidth = wide;
    c.stroke();
  }

  const FOODS = {
    carrot: function() {
      [[-4, -0.5], [4, 0], [12, 0.5]].forEach(function(p) {
        c.save();
        c.translate(22 + p[0] * 0.4, -20);
        c.rotate(0.75 + p[1]);
        trace([-4, 0, -9, -16, 0, -30, 9, -16, 4, 0], '#5cb045', '#2f6a22', 2.6);
        c.restore();
      });
      trace([14, -32, 34, -26, 33, -8, 20, 14, -36, 40, -44, 42, -42, 34, -20, -16, 14, -32], '#ff8f2e', '#9c4a08');
      [[2, -18, 12, -10], [-10, -2, 2, 6], [-20, 14, -11, 20]].forEach(function(p) { curve([p[0], p[1], p[2] - 4, p[1] + 4, p[2], p[3]], '#c9620f', 3); });
    },
    banana: function() {
      trace([-34, -22, -28, 30, 22, 28, 38, 26, 44, 10, 42, 4, 36, 6, 6, 14, -20, -30, -26, -34, -34, -22], '#ffd93b', '#8a6410');
      curve([-26, -20, -14, 18, 34, 14], '#e0b020', 3);
      trace([-34, -22, -38, -34, -30, -38, -22, -38, -22, -29], '#8a6410', '#5e430a', 2.4);
      oval(42, 7, 3.4, 4, '#5e430a');
    },
    meat: function() {
      c.save();
      c.rotate(-0.6);
      [[36, -7], [36, 7]].forEach(function(p) { oval(p[0], p[1], 8.4, 8.4, '#fffaf0', '#8d7b68'); });
      c.beginPath();
      c.rect(8, -5, 28, 10);
      finish('#fffaf0', '#8d7b68');
      c.fillStyle = '#fffaf0';
      c.fillRect(10, -3.2, 28, 6.4);
      trace([20, 0, 14, 26, -16, 26, -42, 24, -42, 0, -42, -24, -16, -26, 14, -26, 20, 0], '#c56a3e', '#6b2f14');
      oval(-18, -9, 14, 6, '#e09163', null, -0.2);
      c.restore();
    },
    fish: function() {
      trace([20, 0, 42, -24, 44, -20, 36, 0, 44, 20, 42, 24, 20, 2], '#6fa9d6', '#24506f');
      trace([26, 0, 8, -28, -14, -24, -36, -18, -44, 2, -34, 22, -12, 24, 10, 24, 26, 0], '#8cc4ea', '#24506f');
      trace([-40, 6, -24, 22, -10, 22, 8, 22, 18, 8, -10, 14, -40, 6], '#dff1fb');
      curve([-18, -14, -10, 0, -18, 14], '#24506f', 2.6);
      oval(-30, -4, 4, 4.6, '#22303a');
      oval(-31.4, -5.6, 1.4, 1.4, '#ffffff');
      [[0, -6], [10, 2], [0, 8]].forEach(function(p) { curve([p[0], p[1] - 4, p[0] + 4, p[1], p[0], p[1] + 4], '#4d86ae', 2.2); });
    },
    cheese: function() {
      trace([-42, 6, -10, -30, 30, -28, 42, -20, 42, 4, -42, 8, -42, 6], '#ffe07a', '#946a08');
      trace([-42, 8, 0, 7, 42, 4, 42, 16, 42, 28, 0, 33, -40, 32, -43, 20, -42, 8], '#ffc933', '#946a08');
      [[-22, 20, 6.4], [6, 18, 8], [28, 20, 5]].forEach(function(p) { oval(p[0], p[1], p[2], p[2] * 0.86, '#e0a010', '#946a08', 0, 2); });
      oval(12, -14, 7, 3.6, '#ecbf3a', '#946a08', -0.1, 2);
    },
    grass: function() {
      [[-30, -24, -0.3, '#5fb23a'], [30, -22, 0.3, '#5fb23a'], [-18, -38, -0.15, '#7cc94f'], [18, -40, 0.15, '#7cc94f'], [0, -46, 0, '#93dc62']].forEach(function(p) {
        const x = p[0] * 0.5;
        trace([x - 9, 32, x - 9, 6, p[0] - 4, p[1] + 20, p[0] + p[2] * 20, p[1], p[0] + 5, p[1] + 22, x + 9, 8, x + 9, 32, x, 35, x - 9, 32], p[3], '#2f6b1c');
      });
      trace([-34, 26, -20, 18, 0, 22, 20, 18, 34, 26, 34, 38, 0, 42, -34, 38, -34, 26], '#6bbd45', '#2f6b1c');
    },
    hay: function() {
      trace([-38, 30, -46, -4, -26, -16, -30, -30, 0, -32, 30, -30, 26, -16, 46, -4, 38, 30, 0, 38, -38, 30], '#f2cf5b', '#8d6a12');
      [[-28, 26, -20, -20], [-14, 32, -8, -28], [2, 34, 2, -30], [16, 32, 10, -26], [28, 26, 22, -18], [-34, 8, -16, -8], [34, 8, 18, -10]].forEach(function(p) { curve([p[0], p[1], (p[0] + p[2]) / 2 + 3, (p[1] + p[3]) / 2, p[2], p[3]], '#c99a24', 2.6); });
      [[-20, -28, -28, -42], [0, -31, 3, -46], [20, -28, 30, -40]].forEach(function(p) { curve([p[0], p[1], p[0], p[1] - 6, p[2], p[3]], '#8d6a12', 3); });
      curve([-30, -4, 0, 8, 30, -4], '#d3542f', 7);
    },
    bone: function() {
      c.save();
      c.rotate(-0.5);
      trace([-22, -9, -28, -30, -50, -22, -44, -2, -54, 14, -32, 28, -22, 9, 0, 7, 22, 9, 32, 28, 54, 14, 44, -2, 50, -22, 28, -30, 22, -9, 0, -7, -22, -9], '#fbf4e0', '#8d7a55');
      curve([-20, -3, 0, -2, 18, -3], '#ffffff', 4);
      c.restore();
    },
    corn: function() {
      trace([-19, 22, -23, -8, -14, -36, 0, -46, 14, -36, 23, -8, 19, 22, 0, 32, -19, 22], '#ffd23e', '#94690a');
      [-28, -15, -2, 11].forEach(function(y, row) {
        (row ? [-12, 0, 12] : [-6, 6]).forEach(function(x) { oval(x, y, 4.6, 5, '#ffe680', '#d9a21b', 0, 1.6); });
      });
      trace([0, 42, -24, 34, -38, 8, -36, -14, -20, 6, -6, 24, 0, 42], '#6bbd45', '#2f6b1c');
      trace([0, 42, 24, 34, 38, 8, 36, -14, 20, 6, 6, 24, 0, 42], '#7cc94f', '#2f6b1c');
    },
    fly: function(t) {
      const beat = Math.sin(t * 16) * 0.12;
      oval(-20, -16, 20, 12, '#dff1fb', '#6d8ea3', 0.6 + beat, 3);
      oval(20, -16, 20, 12, '#dff1fb', '#6d8ea3', -0.6 - beat, 3);
      [[-16, 14], [-18, 24], [16, 14], [18, 24]].forEach(function(p) { curve([p[0] * 0.5, p[1] - 4, p[0], p[1], p[0] * 1.5, p[1] + 8], '#2f3a4a', 3); });
      oval(0, 12, 17, 23, '#6b7a8f', '#2f3a4a');
      curve([-13, 10, 0, 14, 13, 10], '#2f3a4a', 3);
      curve([-11, 21, 0, 25, 11, 21], '#2f3a4a', 3);
      oval(0, -14, 15, 13, '#6b7a8f', '#2f3a4a');
      oval(-9, -17, 8, 9, '#e5533d', '#2f3a4a');
      oval(9, -17, 8, 9, '#e5533d', '#2f3a4a');
      oval(-7, -20, 2.4, 2.8, '#ffffff');
      oval(11, -20, 2.4, 2.8, '#ffffff');
      curve([-4, -5, 0, -3, 4, -5], '#2f3a4a', 2);
    },
    acorn: function() {
      trace([-24, -6, -26, 24, 0, 42, 26, 24, 24, -6], '#d08a3e', '#5c3410');
      oval(-9, 10, 4, 10, '#e9b06a', null, 0.15);
      trace([-32, -4, -34, -34, 0, -34, 34, -34, 32, -4, 0, 4, -32, -4], '#8a5526', '#5c3410');
      [[-18, -18], [0, -20], [18, -18], [-9, -10], [9, -10]].forEach(function(p) { curve([p[0] - 5, p[1], p[0], p[1] + 5, p[0] + 5, p[1]], '#5c3410', 2.2); });
      curve([0, -32, 0, -40, 6, -46], '#5c3410', 5);
    },
    worm: function(t) {
      const w = Math.sin(t * 4) * 5;
      const path = [-38, 18, -26, -26 + w, -10, 2, 4, 30 - w, 16, 0, 22, -20 + w, 34, -14];
      curve(path, '#8c3350', 21);
      curve(path, '#f58aa5', 15);
      [[-26, -5], [-12, 0], [3, 13], [16, 1]].forEach(function(p) { oval(p[0], p[1], 2, 5, '#d9627f'); });
      oval(33, -16, 13, 12, '#f58aa5', '#8c3350');
      oval(29, -18, 2.8, 3.4, '#2b1d16');
      oval(38, -18, 2.8, 3.4, '#2b1d16');
      curve([30, -11, 33.5, -8, 37, -11], '#2b1d16', 2);
    }
  };

  return function(ctx, key, bites, t) {
    c = ctx;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (bites > 0) {
      // Everything but round bites out of one side.
      c.beginPath();
      c.rect(-70, -70, 140, 140);
      const deep = bites * 78;
      [-30, 0, 30].forEach(function(y, i) {
        c.moveTo(56 - deep + (i % 2 ? 0 : 6) + 17, y);
        c.arc(56 - deep + (i % 2 ? 0 : 6), y, 17, 0, Math.PI * 2);
      });
      c.clip('evenodd');
      c.beginPath();
      c.rect(-70, -70, 126 - deep, 140);
      c.clip();
    }
    FOODS[key](t || 0);
    c.restore();
  };
})();
