const GROWN_UPS_WRONG_REST_MS = 2000;
const GROWN_UPS_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'delete', '0', 'ok'];

function makeGrownUpProblem(random, previous) {
  for (;;) {
    const problem = { a: 3 + Math.floor(random() * 7), b: 3 + Math.floor(random() * 7) };
    if (!previous || problem.a !== previous.a || problem.b !== previous.b) return problem;
  }
}

function isGrownUpAnswer(problem, typed) {
  return typed !== '' && Number(typed) === problem.a * problem.b;
}

function grownUpKeyHtml(key) {
  if (key === 'delete') return '<button type="button" class="grown-ups__key" data-key="delete" aria-label="Delete">⌫</button>';
  if (key === 'ok') return '<button type="button" class="grown-ups__key grown-ups__key--ok" data-key="ok">OK</button>';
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
    '<div class="grown-ups__keys">' + GROWN_UPS_KEYS.map(grownUpKeyHtml).join('') + '</div>' +
    '</div>';
  document.body.appendChild(dialog);

  const card = dialog.querySelector('.grown-ups__card');
  const sum = dialog.querySelector('.grown-ups__sum');
  const answer = dialog.querySelector('.grown-ups__answer');
  const keys = dialog.querySelectorAll('.grown-ups__key');
  let problem = null;
  let typed = '';
  let resting = false;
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
    if (typed === '') return;
    if (isGrownUpAnswer(problem, typed)) {
      const unlock = onRight;
      close();
      unlock();
      return;
    }
    resting = true;
    show();
    setTimeout(function () {
      resting = false;
      deal();
    }, GROWN_UPS_WRONG_REST_MS);
  }

  function press(key) {
    if (key === 'ok') {
      check();
      return;
    }
    if (key === 'delete') typed = typed.slice(0, -1);
    else if (typed.length < 2) typed += key;
    show();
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
  module.exports = { makeGrownUpProblem, isGrownUpAnswer };
}
