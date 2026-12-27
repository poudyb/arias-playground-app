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
