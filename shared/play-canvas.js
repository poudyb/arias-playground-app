// A canvas a whole game is drawn on: it keeps the canvas sharp and the size of
// its box, runs the frames while there is something to move, and sleeps when
// there isn't.
//
// `onFrame(ctx, w, h, dt)` draws one frame, w and h in CSS px, and returns true
// for as long as it wants another. `onResize(w, h)` hears about a new size first.
//
// On an old iPad that can't keep up, it draws fewer pixels rather than fewer
// frames.
const SLOW_FRAME_MS = 30;
const SLOW_FRAMES = 40;

function createPlayCanvas(canvas, options) {
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let frame = null;
  let last = 0;
  let stopped = true;
  let sharp = Math.min(2, window.devicePixelRatio || 1);
  let slow = 0;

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
    slow = now - last > SLOW_FRAME_MS ? slow + 1 : Math.max(0, slow - 2);
    if (slow > SLOW_FRAMES && sharp > 1) {
      sharp = Math.max(1, sharp * 0.75);
      slow = 0;
      measure();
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
    size: function() { return { w: w, h: h }; },
    at: function(event) {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
  };
}
