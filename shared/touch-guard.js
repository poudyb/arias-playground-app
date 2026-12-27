// iOS Safari ignores user-scalable=no, so intercept gesture events to prevent pinch-zoom.
// Gated on visualViewport.scale: if the page is already zoomed (e.g. carried over from a prior
// session), let the pinch through so the user can pinch back out — never trap them zoomed in.
(function () {
  if (!window.visualViewport) return;
  const viewport = window.visualViewport;

  function isZoomed() {
    return viewport.scale > 1.001;
  }

  function block(event) {
    if (isZoomed()) return;
    event.preventDefault();
  }

  function showZoomed() {
    document.documentElement.classList.toggle('is-zoomed-in', isZoomed());
  }

  document.addEventListener('gesturestart', block, { passive: false });
  document.addEventListener('gesturechange', block, { passive: false });
  viewport.addEventListener('resize', showZoomed);
  viewport.addEventListener('scroll', showZoomed);
  window.addEventListener('pageshow', showZoomed);
  showZoomed();
})();

(function () {
  const TAP_SLOP = 24;
  const NEEDS_THE_BROWSERS_OWN_TAP = 'label, select, input';
  const touches = new Map();

  function onStart(event) {
    for (const touch of event.changedTouches) {
      touches.set(touch.identifier, { x: touch.clientX, y: touch.clientY, target: touch.target, overlaps: false, moved: false, resting: false });
    }
    if (touches.size > 1) touches.forEach(function (touch) { touch.overlaps = true; });
  }

  function onMove(event) {
    for (const touch of event.changedTouches) {
      const held = touches.get(touch.identifier);
      if (held && Math.hypot(touch.clientX - held.x, touch.clientY - held.y) > TAP_SLOP) held.moved = true;
    }
  }

  function belongsToTheBrowser(touch) {
    if (touch.moved) return true;
    if (touch.overlaps) return false;
    return document.documentElement.classList.contains('is-zoomed-in') || Boolean(touch.target.closest(NEEDS_THE_BROWSERS_OWN_TAP));
  }

  function markOlderAsResting(finished) {
    for (const [id, touch] of touches) {
      if (id === finished) return;
      touch.resting = true;
    }
  }

  function onEnd(event) {
    for (const touch of event.changedTouches) {
      const held = touches.get(touch.identifier);
      if (!held) continue;
      markOlderAsResting(touch.identifier);
      touches.delete(touch.identifier);
      if (belongsToTheBrowser(held)) continue;
      if (event.cancelable) event.preventDefault();
      if (held.resting || !held.target.isConnected || held.target.closest(':disabled')) continue;
      held.target.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        detail: 1,
        clientX: touch.clientX,
        clientY: touch.clientY
      }));
    }
  }

  function onCancel(event) {
    for (const touch of event.changedTouches) touches.delete(touch.identifier);
  }

  const watch = { capture: true, passive: true };
  document.addEventListener('touchstart', onStart, watch);
  document.addEventListener('touchmove', onMove, watch);
  document.addEventListener('touchend', onEnd, { capture: true, passive: false });
  document.addEventListener('touchcancel', onCancel, watch);
})();

(function () {
  let opening = null;

  document.addEventListener('click', function (event) {
    const link = event.target.closest('a[href]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (opening) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    opening = link;
    link.classList.add('is-opening');
  }, true);

  window.addEventListener('pageshow', function () {
    if (!opening) return;
    opening.classList.remove('is-opening');
    opening = null;
  });
})();
