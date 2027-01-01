// A canvas a whole game is drawn on: it keeps the canvas sharp and the size of
// its box, runs the frames while there is something to move, and sleeps when
// there isn't.
//
// `onFrame(ctx, w, h, dt)` draws one frame, w and h in CSS px, and returns true
// for as long as it wants another. `onResize(w, h)` hears about a new size first.
//
// On an old iPad that can't keep up, it draws fewer pixels rather than fewer
// frames.
const SLOW_FRAME_MS = 22;
const FRAMES_JUDGED = 20;
const SLOW_FRAMES = 12;
const SHARPNESS_KEY = 'ariaPlaySharpness';
const REMEMBERED_MS = 7 * 24 * 60 * 60 * 1000;

function readSharpness() {
  try {
    const known = JSON.parse(localStorage.getItem(SHARPNESS_KEY));
    return known && known.until > Date.now() ? known.sharp : 2;
  } catch (_) {
    return 2;
  }
}

function createPlayCanvas(canvas, options) {
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let frame = null;
  let last = 0;
  let stopped = true;
  let sharp = Math.min(2, window.devicePixelRatio || 1, readSharpness());
  let slow = 0;
  let judged = 0;
  const layers = {};

  function measure() {
    const rect = canvas.getBoundingClientRect();
    const pxW = Math.max(1, Math.round(rect.width * sharp));
    const pxH = Math.max(1, Math.round(rect.height * sharp));
    if (canvas.width !== pxW) canvas.width = pxW;
    if (canvas.height !== pxH) canvas.height = pxH;
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    if (rect.width === w && rect.height === h) return;
    w = rect.width;
    h = rect.height;
    options.onResize(w, h);
  }

  function run(now) {
    frame = null;
    judged += 1;
    if (now - last > SLOW_FRAME_MS) slow += 1;
    if (judged === FRAMES_JUDGED) {
      if (slow >= SLOW_FRAMES && sharp > 1) {
        sharp = Math.max(1, sharp * 0.75);
        localStorage.setItem(SHARPNESS_KEY, JSON.stringify({ sharp: sharp, until: Date.now() + REMEMBERED_MS }));
        measure();
      }
      judged = 0;
      slow = 0;
    }
    const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000));
    last = now;
    ctx.clearRect(0, 0, w, h);
    if (options.onFrame(ctx, w, h, dt) && !stopped) frame = requestAnimationFrame(run);
  }

  function wake() {
    if (frame != null || stopped) return;
    last = performance.now();
    frame = requestAnimationFrame(run);
  }

  function drawStill(name, box, version, paint) {
    const top = Math.floor(box.top * sharp);
    const tall = Math.ceil(box.bottom * sharp) - top;
    const wide = canvas.width;
    const drawnFor = [top, tall, wide, sharp, version].join(' ');
    const layer = layers[name] = layers[name] || { canvas: document.createElement('canvas'), drawnFor: null };
    if (layer.drawnFor !== drawnFor) {
      layer.drawnFor = drawnFor;
      layer.canvas.width = wide;
      layer.canvas.height = tall;
      const c = layer.canvas.getContext('2d');
      c.setTransform(sharp, 0, 0, sharp, 0, -top);
      paint(c);
    }
    ctx.drawImage(layer.canvas, 0, top / sharp, wide / sharp, tall / sharp);
  }

  new ResizeObserver(function() {
    if (stopped) return;
    measure();
    wake();
  }).observe(canvas);

  return {
    start: function() {
      stopped = false;
      measure();
      wake();
    },
    stop: function() {
      stopped = true;
      if (frame != null) cancelAnimationFrame(frame);
      frame = null;
    },
    wake: wake,
    drawStill: drawStill,
    size: function() { return { w: w, h: h }; },
    at: function(event) {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
  };
}
