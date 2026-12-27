(function () {
  const visit = Math.random().toString(36).slice(2);
  const letZoom = new URLSearchParams(location.search).has('letzoom')
    && performance.getEntriesByType('navigation')[0].type !== 'reload';

  if (letZoom) {
    ['gesturestart', 'gesturechange'].forEach(function (name) {
      window.addEventListener(name, function (event) { event.stopImmediatePropagation(); }, true);
    });
    document.addEventListener('DOMContentLoaded', function () {
      const style = document.createElement('style');
      style.textContent = '* { touch-action: auto !important; }';
      document.head.append(style);
    });
  }

  window.heard = [];
  const speak = speechSynthesis.speak.bind(speechSynthesis);
  speechSynthesis.speak = function (utterance) {
    utterance.addEventListener('start', function () { window.heard.push(utterance.text); });
    speak(utterance);
  };

  function post(path, body) {
    return fetch(path, { method: 'POST', body: JSON.stringify(body) });
  }

  async function follow() {
    const response = await fetch('/__orders/' + visit, { cache: 'no-store' });
    const order = await response.json();
    let answer;
    try {
      answer = { value: await (0, eval)(order.code) };
    } catch (error) {
      answer = { trouble: String(error) };
    }
    await post('/__answer/' + order.id, answer);
    return follow();
  }

  window.addEventListener('load', function () {
    post('/__here', { visit: visit, path: location.pathname }).then(follow);
  });
})();
