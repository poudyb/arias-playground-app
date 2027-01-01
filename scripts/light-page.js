const stage = document.getElementById('app-main');
const wheel = document.getElementById('wheel');
const marker = document.getElementById('marker');
const choices = document.getElementById('choices');
const bulb = document.getElementById('bulb');
const presets = [
  ['Red', 0], ['Orange', 32], ['Yellow', 55],
  ['Green', 128], ['Blue', 216], ['Purple', 280]
];
let hue = 55;
let finger = null;

function stopLight() {
  finger = null;
  stopVoices();
}

const session = createTimedSession({
  sessionKey: 'ariaLightSession',
  statsKey: 'ariaLightStats',
  defaultStats: createLightStats,
  normalizeStats: function (saved) { return normalizeStatsBySchema(saved, createLightStats()); },
  stopGame: stopLight,
  renderSummary: function (board, stats) {
    if (stats.wheel) appendScoreSection(board, { icon: '🌈', title: 'Color wheel', body: String(stats.wheel) });
    if (stats.presets) appendScoreSection(board, { icon: '💡', title: 'Preset colors', body: String(stats.presets) });
  }
});

function lightColor(degrees, radius) {
  return 'hsl(' + degrees + ' 100% ' + (100 - 50 * radius) + '%)';
}

function light(degrees, radius) {
  hue = degrees;
  const angle = degrees * Math.PI / 180;
  stage.style.color = lightColor(degrees, radius);
  marker.style.left = 50 + Math.sin(angle) * radius * 50 + '%';
  marker.style.top = 50 - Math.cos(angle) * radius * 50 + '%';
  presets.forEach(function ([, value], index) {
    choices.children[index].setAttribute('aria-pressed', String(radius === 1 && value === degrees));
  });
}

function pick(event) {
  const box = wheel.getBoundingClientRect();
  const offset = function (distance) { return Math.abs(distance) < 1 ? 0 : distance * 2 / box.width; };
  const x = offset(event.clientX - box.left - box.width / 2);
  const y = offset(event.clientY - box.top - box.height / 2);
  const radius = Math.min(1, Math.hypot(x, y));
  light((Math.atan2(x, -y) * 180 / Math.PI + 360) % 360, radius);
}

wheel.addEventListener('pointerdown', function (event) {
  finger = event.pointerId;
  wheel.setPointerCapture(finger);
  pick(event);
  session.mutateStats(function (stats) { stats.wheel++; });
});
wheel.addEventListener('pointermove', function (event) {
  if (finger === event.pointerId && wheel.hasPointerCapture(finger)) pick(event);
});
wheel.addEventListener('lostpointercapture', function (event) {
  if (finger === event.pointerId) finger = null;
});

function choose([name, degrees]) {
  finger = null;
  light(degrees, 1);
  session.mutateStats(function (stats) { stats.presets++; });
  speakText(name);
}

presets.forEach(function (preset) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', preset[0]);
  button.style.backgroundColor = lightColor(preset[1], 1);
  button.addEventListener('click', function () { choose(preset); });
  choices.appendChild(button);
});
bulb.addEventListener('click', function () {
  choose(presets.find(function ([, degrees]) { return degrees > hue; }) || presets[0]);
});
light(hue, 1);
initGamePage({ session, stop: stopLight });
