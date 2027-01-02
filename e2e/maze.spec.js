const { atEverySize, expect } = require('./play');

atEverySize(function (test) {
  test('maze.html waits until the girl reaches the animal before they cheer', { tag: '@core' }, async ({ page, open, press, proof }) => {
    await open('maze.html');
    await page.evaluate(function () {
      window.buildMazeBoard = function () { return boardFromRows(['.....', 'K.H.F', '..H..']); };
      window.pickGardenFriend = function () { return FRIENDS.find(function (animal) { return animal.key === 'owl'; }); };
    });
    await press(page.getByRole('button', { name: 'girl', exact: true }));
    await page.clock.runFor(800);
    const field = page.locator('#maze-field');
    const girl = page.locator('.maze-piece--you');
    const animal = page.locator('.maze-piece--friend');
    const box = await field.boundingBox();
    const tile = box.width / 5;
    async function walkTo(x, y) {
      await press(field, { position: { x: x * tile, y: y * tile } });
      await page.clock.runFor(1000);
    }
    await walkTo(1.5, 0.5);
    await walkTo(3.5, 0.5);
    await walkTo(3.8, 1.5);
    await proof('beside');
    await expect(girl).not.toHaveClass(/is-cheering/);
    const owl = animal.locator('img');
    const picture = await owl.boundingBox();
    await press(owl, { position: { x: picture.width * 0.32, y: picture.height * 0.18 } });
    await page.clock.runFor(180);
    await expect(girl).toHaveClass(/is-cheering/);
    await expect(animal).toHaveClass(/is-cheering/);
    await proof('together');
    await page.clock.runFor(2700);
    await expect(girl).not.toHaveClass(/is-cheering/);
  });
});
