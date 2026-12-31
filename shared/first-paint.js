const pageRoot = document.documentElement;
const opensFromSavedCopy = !!(navigator.serviceWorker && navigator.serviceWorker.controller);

function showPage() {
  pageRoot.classList.remove('is-opening');
}

if (opensFromSavedCopy || !pageRoot.hasAttribute('data-cards-first')) {
  pageRoot.classList.add('is-opening');
  document.addEventListener('DOMContentLoaded', function() {
    if (opensFromSavedCopy && seasonPainting) whenPaintingArrives(showPage);
    else showPage();
  });
}
