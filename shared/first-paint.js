function waitForWholePage() {
  const wait = document.createElement('link');
  wait.rel = 'expect';
  wait.href = '#page-ready';
  wait.setAttribute('blocking', 'render');
  document.head.appendChild(wait);
}

const opensFromSavedCopy = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
if (opensFromSavedCopy) waitForWholePage();
