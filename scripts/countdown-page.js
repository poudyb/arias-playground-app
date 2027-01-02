const FROM = 20;
const FAVORITE = 15;
const VOICE_JOINS_AT = 11;
const WORDS = ['', 'One!', 'Two!', 'Three!', 'Four!', 'Five!', 'Six!', 'Seven!', 'Eight!', 'Nine!', 'Ten!',
  'Eleven!', 'Twelve!', 'Thirteen!', 'Fourteen!', 'Fifteen!', 'Sixteen!', 'Seventeen!', 'Eighteen!', 'Nineteen!', 'Twenty!'];
const COLORS = ['#ffd166', '#7ce0ff', '#ff9ecb', '#b7f58a', '#c9a6ff', '#ffffff'];
const PARTY_SECONDS = 24;
const AULD_LANG_SYNE = [
  [3, 1], [5, 1.5], [5, 0.5], [5, 1], [7, 1], [6, 1.5], [5, 0.5], [6, 1], [7, 1], [5, 1.5], [5, 0.5], [7, 1], [8, 1], [9, 3],
  [9, 1], [8, 1.5], [7, 0.5], [7, 1], [5, 1], [6, 1.5], [5, 0.5], [6, 1], [7, 1], [5, 1.5], [4, 0.5], [4, 1], [3, 1], [5, 3]
];
const BEAT_MS = 480;

const ball = document.getElementById('ball');
const countEl = document.getElementById('count');
const wallClock = document.getElementById('wall-clock');
const sky = document.getElementById('sky');
const pen = sky.getContext('2d');
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const audio = createAudioFeedback();
const sounds = createPartySounds(audio);
const acts = createPartyActs(document.getElementById('acts'), burst);

let timers = [];
let sparks = [];
let confetti = [];
let drawing = false;
let drawnAt = 0;
let screenLock = null;

function later(ms, fn) {
  timers.push(setTimeout(fn, ms));
}

function forgetTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function pop(el) {
  el.classList.remove('pops');
  void el.offsetWidth;
  el.classList.add('pops');
}

function showCount(text, down) {
  countEl.textContent = text;
  ball.style.setProperty('--down', down);
  ball.classList.toggle('is-fifteen', text === FAVORITE);
  ball.classList.toggle('is-year', text > FROM);
  pop(countEl);
}

function newYear() {
  const today = new Date();
  return today.getFullYear() + (today.getMonth() === 0 ? 0 : 1);
}

async function keepScreenOn() {
  if (!navigator.wakeLock || screenLock) return;
  const asked = navigator.wakeLock.request('screen');
  screenLock = asked;
  try {
    const lock = await asked;
    lock.addEventListener('release', function() { if (screenLock === asked) screenLock = null; });
  } catch (_) {
    if (screenLock === asked) screenLock = null;
  }
}

function letScreenSleep() {
  const asked = screenLock;
  screenLock = null;
  if (asked) asked.then(function(lock) { return lock.release(); }, function() {});
}

function ready() {
  letScreenSleep();
  forgetTimers();
  cancelSpeech();
  document.body.dataset.stage = 'ready';
  showCount(FROM, 0);
}

function countTo(number) {
  showCount(number, (FROM - number) / FROM);
  const isSpoken = number === FAVORITE || number <= VOICE_JOINS_AT;
  if (isSpoken) cryOut([WORDS[number]]);
  else {
    keepVoiceAwake(WORDS[number]);
    audio.playKnock();
  }
}

function keepVoiceAwake(word) {
  speakSequence([word], { rates: [SHOUT.rate], volumes: [0] });
}

function start() {
  keepScreenOn();
  forgetTimers();
  document.body.dataset.stage = 'counting';
  const began = performance.now();
  const tick = function(number) {
    if (number === 0) return celebrate();
    countTo(number);
    later(began + (FROM - number + 1) * 1000 - performance.now(), function() { tick(number - 1); });
  };
  tick(FROM);
}

function celebrate() {
  document.body.dataset.stage = 'party';
  showCount(newYear(), 1);
  cryOut(['Happy New Year!']);
  audio.playFanfare();
  for (let at = 0; at < PARTY_SECONDS * 1000; at += 550) {
    later(at, function() { burst(innerWidth * (0.1 + Math.random() * 0.8), innerHeight * (0.1 + Math.random() * 0.5)); });
  }
  for (let at = 0; at < PARTY_SECONDS * 1000; at += 4000) later(at, throwConfetti);
  let at = 2600;
  AULD_LANG_SYNE.forEach(function(note) {
    later(at, function() { audio.playPluck(note[0]); });
    at += note[1] * BEAT_MS;
  });
  later(Math.max(at, PARTY_SECONDS * 1000) + 1500, ready);
}

function burst(x, y, size = 1) {
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const reach = Math.min(innerWidth, innerHeight) * 0.42 * size;
  const many = sparks.length > 300 ? 0 : 36;
  for (let i = 0; i < many; i++) {
    const angle = i / many * Math.PI * 2;
    const speed = reach * (i % 2 ? 1 : 0.6);
    sparks.push({ x: x, y: y, across: Math.cos(angle) * speed, down: Math.sin(angle) * speed, age: 0, color: i % 2 ? color : '#ffe08a' });
  }
  keepDrawing();
}

function throwConfetti() {
  if (still) return;
  for (let i = 0; i < 90; i++) {
    confetti.push({ x: Math.random() * innerWidth, y: -Math.random() * innerHeight, fall: 160 + Math.random() * 160, turn: Math.random() * 6, color: COLORS[i % COLORS.length] });
  }
  keepDrawing();
}

function drawConfetti(passed) {
  pen.globalAlpha = 1;
  confetti.forEach(function(paper) {
    paper.y += paper.fall * passed;
    paper.turn += 3 * passed;
    pen.fillStyle = paper.color;
    pen.fillRect(paper.x + Math.sin(paper.turn) * 24, paper.y, 14, 4 + 14 * Math.abs(Math.cos(paper.turn)));
  });
  confetti = confetti.filter(function(paper) { return paper.y < innerHeight; });
}

function keepDrawing() {
  if (drawing) return;
  drawing = true;
  drawnAt = performance.now();
  requestAnimationFrame(draw);
}

function draw(now) {
  const passed = Math.min(0.05, Math.max(0, now - drawnAt) / 1000);
  drawnAt = now;
  pen.clearRect(0, 0, sky.width, sky.height);
  sparks.forEach(function(spark) {
    spark.age += passed / 1.6;
    const out = 1 - Math.pow(1 - Math.min(1, still ? 0.5 : spark.age), 3);
    pen.globalAlpha = Math.max(0, 1 - spark.age);
    pen.strokeStyle = spark.color;
    const x = spark.x + spark.across * out;
    const y = spark.y + spark.down * out + (still ? 0 : 70 * spark.age * spark.age);
    const tail = 0.22 * (1 - spark.age);
    pen.lineWidth = 9 * (1 - 0.5 * spark.age);
    pen.beginPath();
    pen.moveTo(x - spark.across * tail, y - spark.down * tail);
    pen.lineTo(x, y);
    pen.stroke();
  });
  sparks = sparks.filter(function(spark) { return spark.age < 1; });
  drawConfetti(passed);
  drawing = sparks.length + confetti.length > 0;
  if (drawing) requestAnimationFrame(draw);
  else pen.clearRect(0, 0, sky.width, sky.height);
}

function fitSky() {
  sky.width = sky.clientWidth;
  sky.height = sky.clientHeight;
  pen.lineCap = 'round';
}

function showTime() {
  wallClock.textContent = new Date().toLocaleTimeString('en-US');
  setTimeout(showTime, 1000 - Date.now() % 1000);
}

document.getElementById('app-main').addEventListener('click', function(event) {
  if (document.body.dataset.stage === 'ready') return start();
  if (event.target.closest('#ball')) pop(countEl);
  burst(event.clientX, event.clientY);
});

document.getElementById('party').addEventListener('click', function(event) {
  const toy = event.target.closest('button');
  if (!toy) return;
  pop(toy);
  sounds[toy.dataset.act]();
  acts[toy.dataset.act](toy);
});

new ResizeObserver(fitSky).observe(sky);
window.addEventListener('pagehide', ready);
document.addEventListener('visibilitychange', function() {
  if (document.hidden) ready();
});
fitSky();
showTime();
