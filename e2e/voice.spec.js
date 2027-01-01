const { atEverySize, expect } = require('./play');

let sizes = 0;

atEverySize(function (test) {
  if (sizes++ > 0) return;

  async function voiceThat(page, kind) {
    await page.addInitScript(function (kind) {
      const voice = { said: [], cancels: 0, stuck: kind === 'stuck', queue: [] };
      window.voice = voice;
      const listed = kind === 'unlisted' ? [] : [{ name: 'A', lang: 'en-US' }];
      Object.defineProperty(window, 'speechSynthesis', { value: Object.assign(new EventTarget(), {
        paused: false, speaking: false, pending: false,
        getVoices: function () { return listed; },
        resume: function () {},
        cancel: function () { voice.cancels += 1; voice.stuck = false; },
        speak: function (utterance) {
          if (!utterance.text || voice.stuck) return;
          voice.said.push(utterance.text);
          setTimeout(function () { utterance.dispatchEvent(new Event('start')); }, 20);
          setTimeout(function () { utterance.dispatchEvent(new Event('end')); }, 200);
        }
      }) });
    }, kind);
  }

  test('an iPad that never lists its voices still talks, countdown.html', { tag: '@core' }, async ({ page, open, press }) => {
    await voiceThat(page, 'unlisted');
    await open('countdown.html');
    await press(page.locator('#ball'));
    await page.clock.runFor(12000);
    expect(await page.evaluate(function () { return voice.said; })).toContain('Eleven!');
  });

  test('a voice that gets stuck is set free and talks again, colors.html', { tag: '@core' }, async ({ page, open }) => {
    await voiceThat(page, 'stuck');
    await open('colors.html');
    await page.mouse.click(5, 300);
    await page.evaluate(function () { speakText('red'); });
    await page.clock.runFor(6000);
    expect(await page.evaluate(function () { return voice.stuck; })).toBe(false);
    await page.evaluate(function () { speakText('blue'); });
    await page.clock.runFor(300);
    expect(await page.evaluate(function () { return voice.said; })).toContain('blue');
  });
});
