(function() {
  const holder = document.getElementById('mode-buttons');
  const btns = Array.from(holder.querySelectorAll('.mode-btn'));
  const DRAG_STARTS_PX = 8;
  const track = document.createElement('div');
  const thumb = document.createElement('span');
  const worn = getComputedStyle(btns.find(function(btn) { return btn.classList.contains('active'); }));
  let drag = null;
  let chosen = null;

  track.className = 'mode-track';
  track.style.setProperty('--mode-color', worn.backgroundColor);
  track.style.setProperty('--mode-edge', worn.borderTopColor);
  thumb.className = 'mode-thumb';
  thumb.setAttribute('aria-hidden', 'true');
  track.appendChild(thumb);
  btns.forEach(function(btn) { track.appendChild(btn); });
  holder.appendChild(track);

  function active() {
    return btns.find(function(btn) { return btn.classList.contains('active'); });
  }

  function place(left, width) {
    thumb.style.width = width + 'px';
    thumb.style.transform = 'translateX(' + left + 'px)';
  }

  function settle() {
    const btn = active();
    if (btn) place(btn.offsetLeft, btn.offsetWidth);
  }

  function snapTo(btn) {
    settle();
    if (btn === chosen) return;
    const moved = chosen != null;
    chosen = btn;
    if (!moved) return;
    thumb.classList.remove('is-snapping');
    void thumb.offsetWidth;
    thumb.classList.add('is-snapping');
    audio.playSnap();
  }

  function under(x) {
    const at = x - track.getBoundingClientRect().left;
    return btns.reduce(function(best, btn) {
      const away = Math.abs(btn.offsetLeft + btn.offsetWidth / 2 - at);
      return away < best.away ? { btn: btn, away: away } : best;
    }, { btn: null, away: Infinity }).btn;
  }

  function follow(x) {
    const btn = under(x);
    const width = btn.offsetWidth;
    const at = x - track.getBoundingClientRect().left - width / 2;
    const first = btns[0].offsetLeft;
    const last = btns[btns.length - 1];
    place(Math.max(first, Math.min(at, last.offsetLeft + last.offsetWidth - width)), width);
    btns.forEach(function(one) { one.classList.toggle('is-under', one === btn); });
  }

  function letGo() {
    track.classList.remove('is-dragging');
    btns.forEach(function(one) { one.classList.remove('is-under'); });
    drag = null;
  }

  track.addEventListener('pointerdown', function(event) {
    if (drag) return;
    drag = { id: event.pointerId, from: event.clientX, moving: false };
  });

  track.addEventListener('pointermove', function(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moving) {
      if (Math.abs(event.clientX - drag.from) < DRAG_STARTS_PX) return;
      drag.moving = true;
      track.setPointerCapture(event.pointerId);
      track.classList.add('is-dragging');
    }
    follow(event.clientX);
  });

  track.addEventListener('pointerup', function(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const moved = drag.moving;
    letGo();
    if (!moved) return;
    const btn = under(event.clientX);
    if (btn !== active()) btn.click();
    settle();
  });

  track.addEventListener('pointercancel', function() {
    letGo();
    settle();
  });

  document.addEventListener('pointerup', function(event) {
    if (drag && event.pointerId === drag.id) letGo();
  });

  new MutationObserver(function() {
    if (drag && drag.moving) return;
    const btn = active();
    if (btn) snapTo(btn);
  }).observe(track, { attributes: true, attributeFilter: ['class'], subtree: true });
  new ResizeObserver(settle).observe(track);
  chosen = active();
  settle();
})();
