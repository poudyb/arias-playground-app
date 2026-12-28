const { atEverySize, expect } = require('./play');

const GAMES = ['alphabet', 'numbers', 'animals', 'shapes', 'colors', 'same-as', 'memory', 'walk', 'maze', 'clock', 'spelling',
  'calculator', 'write', 'paint', 'tangram', 'dots', 'fishing', 'animal-friends'];

function speakOnlyAsSafariDoes() {
  const voice = new EventTarget();
  let allowed = false;
  window.heard = [];
  Object.assign(voice, {
    speaking: false, pending: false, paused: false,
    getVoices: function () { return [{ name: 'Device', lang: 'en-US' }]; },
    cancel: function () {}, pause: function () {}, resume: function () {},
    speak: function (utterance) {
      allowed = allowed || Boolean(window.event) && ['touchend', 'mousedown', 'click'].includes(window.event.type);
      if (!allowed) return;
      window.heard.push(utterance.text);
      setTimeout(function () { utterance.dispatchEvent(new Event('start')); }, 10);
      setTimeout(function () { utterance.dispatchEvent(new Event('end')); }, 200);
    }
  });
  Object.defineProperty(window, 'speechSynthesis', { value: voice, configurable: true });
  window.allowsVoice = function () { return allowed; };
}

atEverySize(function (test) {
  [0, 1, 2].forEach(function (part) {
    test('the first tap in a game turns the voice on, part ' + (part + 1), { tag: '@after-push' }, async ({ page, hasTouch }) => {
      await page.addInitScript(speakOnlyAsSafariDoes);
      for (const game of GAMES.filter(function (_, i) { return i % 3 === part; })) {
        await page.goto('/' + game + '.html?season=none');
        await page.clock.runFor(2500);
        const at = await page.evaluate(function () { return [window.innerWidth * 0.5, window.innerHeight * 0.93]; });
        if (hasTouch) await page.touchscreen.tap(at[0], at[1]);
        else await page.mouse.click(at[0], at[1]);
        expect(await page.evaluate(function () { return window.allowsVoice(); }), game).toBe(true);
      }
    });
  });

  test('Fishing asks for its fish after one tap on the water', { tag: '@core' }, async ({ page, hasTouch }) => {
    await page.addInitScript(speakOnlyAsSafariDoes);
    await page.goto('/fishing.html?season=none');
    await page.clock.runFor(2500);
    const at = await page.evaluate(function () { return [window.innerWidth * 0.5, window.innerHeight * 0.93]; });
    if (hasTouch) await page.touchscreen.tap(at[0], at[1]);
    else await page.mouse.click(at[0], at[1]);
    await expect.poll(function () { return page.evaluate(function () { return window.heard.join(' '); }); }).toMatch(/Can you catch/);
  });
});
