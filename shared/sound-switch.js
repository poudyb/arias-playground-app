const SOUND_KEY = 'ariaSound';
const SOUND_WIGGLE_REST_MS = 1500;
const SPEAKER_WAVES = '<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.6 9.6 0 0 1 0 13.6"/>';
const SPEAKER_CROSS = '<path d="M16 9l6 6M22 9l-6 6"/>';

function soundIsOn(storage) {
  try {
    return storage.getItem(SOUND_KEY) !== 'off';
  } catch (_) {
    return true;
  }
}

function rememberSound(storage, on) {
  try {
    storage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch (_) {}
}

function createSoundSwitch(storage) {
  const home = document.getElementById('link-home');
  const button = document.createElement('button');
  const silencers = [];
  const sounders = [];
  let wiggleRestsUntil = 0;

  function isOn() {
    return soundIsOn(storage);
  }

  function show() {
    const on = isOn();
    button.setAttribute('aria-pressed', String(on));
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path class="sound-switch__body" d="M2.5 9h4l5-4v14l-5-4h-4z"/>' +
      (on ? SPEAKER_WAVES : SPEAKER_CROSS) + '</svg>';
  }

  function placeBesideHome() {
    button.style.left = home.offsetWidth ? home.offsetLeft + home.offsetWidth + 8 + 'px' : '';
  }

  function wiggle() {
    const now = performance.now();
    if (now < wiggleRestsUntil) return;
    wiggleRestsUntil = now + SOUND_WIGGLE_REST_MS;
    button.classList.remove('is-wiggling');
    void button.offsetWidth;
    button.classList.add('is-wiggling');
  }

  button.type = 'button';
  button.id = 'sound-switch';
  button.className = home ? 'home-btn sound-switch' : 'sound-switch';
  button.setAttribute('aria-label', 'Sound');
  button.addEventListener('animationend', function () { button.classList.remove('is-wiggling'); });
  button.addEventListener('click', function () {
    const on = !isOn();
    rememberSound(storage, on);
    show();
    (on ? sounders : silencers).forEach(function (tell) { tell(); });
  });
  window.addEventListener('pageshow', show);
  show();

  if (home) {
    home.after(button);
    placeBesideHome();
    new ResizeObserver(placeBesideHome).observe(home);
  } else {
    document.body.prepend(button);
  }

  return {
    isOn: isOn,
    mayPlay: function () {
      if (isOn()) return true;
      wiggle();
      return false;
    },
    onSilence: function (silence) { silencers.push(silence); },
    onSound: function (sound) { sounders.push(sound); }
  };
}

const SOUND_SWITCH = typeof document === 'undefined' ? null : createSoundSwitch(window.localStorage);

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { soundIsOn, rememberSound };
}
