// Shared per-page lifecycle wiring. Every game page did the same handful of
// things by hand: start the play session + timer, show the first screen, clear
// session storage on the way home, stop the game on pagehide, and re-render on
// bfcache restore (pageshow.persisted). This
// centralizes that so a change to the lifecycle happens in one place.
//
//   initGamePage({
//     session,            // the createTimedSession(...) instance
//     stop,               // tear the running game down (timers, audio, ...)
//     start,              // render the first screen (set the initial mode)
//     onResume            // re-render after a bfcache restore
//   })
function initGamePage(options) {
  const session = options.session;
  const stop = options.stop || function () {};

  session.initPlaySession();
  session.startSessionTimerIfNeeded();
  if (options.start && !session.isSessionEnded()) options.start();

  const linkHome = document.getElementById('link-home');
  if (linkHome) {
    linkHome.addEventListener('click', function () {
      stop();
      session.clearPlaySessionStorage(false);
    });
  }

  const grownUps = document.getElementById('grown-ups');
  if (grownUps) {
    grownUps.addEventListener('click', function () {
      GROWN_UPS.ask(function () {
        session.clearPlaySessionStorage(true);
        window.location.href = 'index.html';
      });
    });
  }

  window.addEventListener('pagehide', function () { stop(); });
  window.addEventListener('pageshow', function (event) {
    if (!event.persisted) return;
    if (!session.resume()) {
      window.location.reload();
      return;
    }
    if (!session.isSessionEnded() && options.onResume) options.onResume();
  });
}
