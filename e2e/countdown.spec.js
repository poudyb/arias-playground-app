const { atEverySize, standInVoice, expect } = require('./play');

atEverySize(function (test) {
  test('countdown.html: one tap counts 20 to a New Year party, the voice says 15 and then 11 to 1', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await standInVoice(page, 500);
    await page.addInitScript(function () {
      window.aloud = [];
      window.silent = [];
      const speak = speechSynthesis.speak;
      speechSynthesis.speak = function (line) {
        if (line.text) (line.volume ? aloud : silent).push(line.text);
        speak(line);
      };
    });
    await open('countdown.html');
    await page.clock.runFor(300);
    await proof('ready');
    const ball = await page.locator('#ball').boundingBox();
    await press(page.locator('#app-main'), { position: { x: ball.x - 60, y: ball.y + 200 } });
    await expect(page.locator('#count')).toHaveText('20');
    await page.clock.runFor(5300);
    await expect(page.locator('#count')).toHaveText('15');
    await expect(page.locator('#ball')).toHaveClass(/is-fifteen/);
    await proof('fifteen');
    for (let i = 0; i < 14; i++) await page.clock.runFor(1000);
    await expect(page.locator('#count')).toHaveText('1');
    await press(page.locator('.party button').first());
    await page.clock.runFor(1500);
    await expect(page.locator('#wish')).toBeVisible();
    await page.clock.runFor(1500);
    await proof('party');
    expect(await page.evaluate(function () { return aloud; })).toEqual(['Fifteen!', 'Eleven!', 'Ten!', 'Nine!', 'Eight!', 'Seven!', 'Six!', 'Five!', 'Four!', 'Three!', 'Two!', 'One!', 'Happy New Year!']);
    expect(await page.evaluate(function () { return silent; }), 'keeps the voice awake, so the next number is on time').toEqual(['Twenty!', 'Nineteen!', 'Eighteen!', 'Seventeen!', 'Sixteen!', 'Fourteen!', 'Thirteen!', 'Twelve!']);
    for (let i = 0; i < 26; i++) await page.clock.runFor(1000);
    await expect(page.locator('#count')).toHaveText('20');
  });
});
