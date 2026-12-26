const GROWN_UPS_RESTS_MS = [2000, 5000, 15000, 30000, 60000];
const GROWN_UPS_ANSWER_DIGITS = 2;
const GROWN_UPS_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'];

function makeGrownUpProblem(random, previous) {
  for (;;) {
    const problem = { a: 3 + Math.floor(random() * 7), b: 3 + Math.floor(random() * 7) };
    const fresh = !previous || problem.a !== previous.a || problem.b !== previous.b;
    if (fresh && String(problem.a * problem.b).length === GROWN_UPS_ANSWER_DIGITS) return problem;
  }
}

function grownUpRestMs(misses) {
  return GROWN_UPS_RESTS_MS[Math.min(misses, GROWN_UPS_RESTS_MS.length) - 1];
}

function isGrownUpAnswer(problem, typed) {
  return typed !== '' && Number(typed) === problem.a * problem.b;
}

function grownUpKeyHtml(key) {
  if (key === '') return '<span aria-hidden="true"></span>';
  if (key === 'delete') return '<button type="button" class="grown-ups__key" data-key="delete" aria-label="Delete">⌫</button>';
  return '<button type="button" class="grown-ups__key" data-key="' + key + '">' + key + '</button>';
}

function createGrownUps() {
  const dialog = document.createElement('div');
  dialog.className = 'grown-ups';
  dialog.hidden = true;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'grown-ups-label');
  dialog.innerHTML = '<div class="grown-ups__card">' +
    '<button type="button" class="grown-ups__close" aria-label="Close">×</button>' +
    '<p class="grown-ups__label" id="grown-ups-label">For grown-ups</p>' +
    '<p class="grown-ups__problem"><span class="grown-ups__sum"></span><span class="grown-ups__answer"></span></p>' +
    '<div class="grown-ups__rest"><span></span></div>' +
    '<div class="grown-ups__keys">' + GROWN_UPS_KEYS.map(grownUpKeyHtml).join('') + '</div>' +
    '</div>';
  document.body.appendChild(dialog);

  const card = dialog.querySelector('.grown-ups__card');
  const sum = dialog.querySelector('.grown-ups__sum');
  const answer = dialog.querySelector('.grown-ups__answer');
  const keys = dialog.querySelectorAll('.grown-ups__key');
  const restBar = dialog.querySelector('.grown-ups__rest span');
  let problem = null;
  let typed = '';
  let resting = false;
  let misses = 0;
  let onRight = null;

  function show() {
    sum.textContent = problem.a + ' × ' + problem.b + ' =';
    answer.textContent = typed || '?';
    answer.classList.toggle('is-empty', typed === '');
    card.classList.toggle('is-wrong', resting);
    keys.forEach(function (key) { key.disabled = resting; });
  }

  function deal() {
    problem = makeGrownUpProblem(Math.random, problem);
    typed = '';
    show();
  }

  function close() {
    dialog.hidden = true;
    onRight = null;
  }

  function check() {
    if (isGrownUpAnswer(problem, typed)) {
      const unlock = onRight;
      misses = 0;
      close();
      unlock();
      return;
    }
    misses += 1;
    const rest = grownUpRestMs(misses);
    restBar.style.animationDuration = rest + 'ms';
    resting = true;
    show();
    setTimeout(function () {
      resting = false;
      deal();
    }, rest);
  }

  function press(key) {
    if (key === 'delete') typed = typed.slice(0, -1);
    else typed += key;
    show();
    if (typed.length === GROWN_UPS_ANSWER_DIGITS) check();
  }

  dialog.querySelector('.grown-ups__close').addEventListener('click', close);
  dialog.querySelector('.grown-ups__keys').addEventListener('click', function (event) {
    const key = event.target.closest('[data-key]');
    if (key && !resting) press(key.dataset.key);
  });

  return {
    ask: function (whenRight) {
      onRight = whenRight;
      if (!resting) deal();
      dialog.hidden = false;
    }
  };
}

const GROWN_UPS = typeof document === 'undefined' ? null : createGrownUps();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { makeGrownUpProblem, isGrownUpAnswer, grownUpRestMs };
}
