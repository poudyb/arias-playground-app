const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { test: base, expect } = require('@playwright/test');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.m4a': 'audio/mp4' };
const GAMES = Array.from(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<a class="(?:game-tile|special-card)[^>]* href="([^"]+)"/g), function (link) { return link[1]; });
const GAMES_IN_A_CHECK = 4;

const test = base.extend({
  site: async ({ page }, use) => {
    const site = { version: 1, isDown: false, broken: null, repainted: null, errors: [], asked: [], askedWhileDown: [] };
    const brokeOff = new Promise(function (resolve) { site.breakOff = resolve; });
    site.brokeOff = function () { return brokeOff; };
    page.on('pageerror', function (error) { site.errors.push(error.message); });
    const server = http.createServer(function (request, response) {
      const name = new URL(request.url, 'http://site').pathname.slice(1) || 'index.html';
      const file = path.join(ROOT, name);
      if (site.isDown) {
        const looksForANewVersion = name === 'sw.js' || request.method === 'HEAD' && name === 'index.html';
        if (!looksForANewVersion) site.askedWhileDown.push(name);
        return request.socket.destroy();
      }
      if (name === site.broken) {
        response.writeHead(500).end();
        return site.breakOff();
      }
      if (!fs.existsSync(file)) return response.writeHead(404).end();
      if (request.method === 'GET') site.asked.push(name);
      let body = fs.readFileSync(file);
      if (name === 'assets/files.json' && site.repainted) body = String(body).replace(new RegExp('(' + site.repainted + '\\?)\\w+'), '$1repainted');
      if (name === 'assets/' + site.repainted) body = Buffer.from('repainted');
      if (name === 'index.html') body = String(body).replace('<html', '<html data-version="' + site.version + '"');
      if (name === 'data/activities.js') body = body + '\nwindow.scriptVersion = "' + site.version + '";';
      response.writeHead(200, { 'content-type': TYPES[path.extname(name)] || 'application/octet-stream', 'last-modified': new Date(Date.UTC(2026, 0, site.version)).toUTCString() });
      response.end(request.method === 'HEAD' ? undefined : body);
    });
    await new Promise(function (ready) { server.listen(0, '127.0.0.1', ready); });
    site.url = 'http://127.0.0.1:' + server.address().port + '/';
    site.saved = function () {
      return page.evaluate(async function () {
        const names = await caches.keys();
        const complete = await Promise.all(names.map(function (name) { return caches.match('complete', { cacheName: name }); }));
        return names.filter(function (_, i) { return complete[i]; }).length;
      });
    };
    site.shows = function () { return page.evaluate(function () { return [document.documentElement.dataset.version, window.scriptVersion]; }); };
    await page.goto(site.url);
    await page.evaluate(function () { return navigator.serviceWorker.register('sw.js'); });
    await expect.poll(site.saved).toBe(1);
    await use(site);
    server.closeAllConnections();
    await new Promise(function (closed) { server.close(closed); });
  }
});

test('once opened, the home page opens with no connection', async ({ page, site }) => {
  site.isDown = true;
  await page.goto(site.url);
  await expect(page.locator('.game-tile, .special-card')).toHaveCount(GAMES.length);
  expect(GAMES.length).toBeGreaterThanOrEqual(18);
  expect(site.askedWhileDown, 'files the saved copy lacks').toEqual([]);
  expect(site.errors).toEqual([]);
});

for (let first = 0; first < GAMES.length; first += GAMES_IN_A_CHECK) {
  const games = GAMES.slice(first, first + GAMES_IN_A_CHECK);
  test('once the home page has opened, these open with no connection, ' + games.join(', '), async ({ page, site }) => {
    site.isDown = true;
    for (const game of games) {
      await page.goto(site.url + game);
      await expect(page.locator('.home-btn'), game).toBeVisible();
    }
    expect(site.askedWhileDown, 'files the saved copy lacks').toEqual([]);
    expect(site.errors).toEqual([]);
  });
}

test('a new version shows from the next screen on, all of it together', async ({ page, site }) => {
  site.version = 2;
  await page.goto(site.url);
  expect(await site.shows()).toEqual(['1', '1']);
  await expect.poll(site.saved).toBe(2);
  await expect.poll(async function () {
    await page.goto(site.url);
    const shown = await site.shows();
    expect(shown[0], 'page and script of one version').toBe(shown[1]);
    return shown[0];
  }).toBe('2');
});

test('a download that breaks off changes nothing, and the next one finishes', async ({ page, site }) => {
  site.version = 2;
  site.broken = 'styles/night.css';
  await page.goto(site.url);
  await site.brokeOff();
  await page.goto(site.url);
  expect(await site.shows()).toEqual(['1', '1']);
  expect(await site.saved()).toBe(1);
  site.broken = null;
  await expect.poll(async function () {
    await page.goto(site.url);
    return site.shows();
  }).toEqual(['2', '2']);
});

test('a new version downloads only the pictures and sounds that changed', async ({ page, site }) => {
  site.version = 2;
  site.repainted = 'spelling/cat.webp';
  site.asked = [];
  await page.goto(site.url);
  await expect.poll(site.saved).toBe(2);
  const downloaded = site.asked.filter(function (name) { return name.startsWith('assets/'); });
  expect(downloaded.sort()).toEqual(['assets/files.json', 'assets/spelling/cat.webp']);
  const newest = await page.evaluate(async function () {
    const name = (await caches.keys()).sort().at(-1);
    const files = await caches.open(name);
    const text = async function (file) { return (await files.match(new URL(file, location.href).href)).text(); };
    return { cat: await text('assets/spelling/cat.webp'), dog: (await text('assets/spelling/dog.webp')).slice(0, 4) };
  });
  expect(newest).toEqual({ cat: 'repainted', dog: 'RIFF' });
});
