const { atEverySize, expect } = require('./play');

atEverySize(function (test) {
  test('countdown.html: one tap counts 20 to a New Year party, the voice says 15 and then 10 to 1', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await page.addInitScript(function () {
      window.said = [];
      const speak = speechSynthesis.speak.bind(speechSynthesis);
      speechSynthesis.speak = function (line) { if (line.text.trim()) said.push(line.text); speak(line); };
    });
    await open('countdown.html');
    await page.clock.runFor(300);
    await proof('ready');
    await press(page.locator('#ball'));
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
    expect(await page.evaluate(function () { return said; })).toEqual(['Fifteen!', 'Ten!', 'Nine!', 'Eight!', 'Seven!', 'Six!', 'Five!', 'Four!', 'Three!', 'Two!', 'One!', 'Happy New Year!']);
    for (let i = 0; i < 26; i++) await page.clock.runFor(1000);
    await expect(page.locator('#count')).toHaveText('20');
  });
});
