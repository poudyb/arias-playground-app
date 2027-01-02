function createPartyActs(layer, burst) {
  const MOST_AT_ONCE = 8;

  function show(className, html, x, y, seconds) {
    const act = document.createElement('div');
    act.className = 'act act--' + className;
    act.style.left = x + 'px';
    act.style.top = y + 'px';
    act.innerHTML = html;
    layer.appendChild(act);
    while (layer.children.length > MOST_AT_ONCE) layer.firstChild.remove();
    setTimeout(function() { act.remove(); }, seconds * 1000);
    return act;
  }

  function topOf(button) {
    const at = button.getBoundingClientRect();
    return [at.left + at.width / 2, at.top + at.height * 0.3];
  }

  function between(from, to) {
    return from + Math.random() * (to - from);
  }

  function glass(className, juice) {
    return '<svg class="' + className + '" viewBox="0 0 60 120"><path d="M8 4 H52 L46 58 Q44 70 30 70 Q16 70 14 58 Z" fill="#ffffff44" stroke="#fff" stroke-width="3.5"/>'
      + '<path d="M11.500 26 H48.500 L44.500 56 Q42.500 66 30 66 Q17.500 66 15.500 56 Z" fill="' + juice + '"/>'
      + '<circle cx="23" cy="48" r="2.600" fill="#fff"/><circle cx="34" cy="38" r="2" fill="#fff"/><circle cx="37" cy="54" r="2.400" fill="#fff"/>'
      + '<path d="M30 70 V108 M14 112 H46" stroke="#fff" stroke-width="4.500" stroke-linecap="round" fill="none"/></svg>';
  }

  return {
    blower: function(button) {
      const at = topOf(button);
      [-1, 1].forEach(function(side) {
        const act = show('blower', '<i></i><b></b>', at[0], at[1], 0.95);
        act.style.setProperty('--lean', side * between(18, 42) + 'deg');
      });
    },
    bell: function() {
      const x = innerWidth * (Math.random() < 0.5 ? 0.17 : 0.83);
      show('bell', '<span>🔔</span><em></em><em></em><em></em>', x, innerHeight * 0.1, 2);
    },
    clink: function() {
      const x = innerWidth * between(0.76, 0.84);
      const y = innerHeight * between(0.2, 0.32);
      show('clink', glass('glass glass--left', '#ffb52e') + glass('glass glass--right', '#ff7ea8'), x, y, 1.7);
      setTimeout(function() { burst(x, y, 0.45); }, 300);
    },
    drum: function(button) {
      document.body.classList.remove('is-rolling');
      void document.body.offsetWidth;
      document.body.classList.add('is-rolling');
      clearTimeout(button.rollEnds);
      button.rollEnds = setTimeout(function() {
        document.body.classList.remove('is-rolling');
        const ball = document.getElementById('ball').getBoundingClientRect();
        burst(ball.left + ball.width / 2, ball.top + ball.height / 2, 1.5);
      }, 1140);
    },
    trumpet: function(button) {
      const at = topOf(button);
      [0, 170, 340, 510, 640].forEach(function(after, i) {
        setTimeout(function() {
          const act = show('note', '♪♫♩♬♪'[i], at[0], at[1], 2.1);
          act.style.setProperty('--across', -between(3, 9) - i * 3 + 'vw');
          act.style.setProperty('--up', -between(38, 62) + 'vh');
          act.style.color = ['#ffd166', '#7ce0ff', '#ff9ecb', '#b7f58a', '#c9a6ff'][i];
        }, after);
      });
    }
  };
}
