const VERSION = 'playroom-';
const COMPLETE = new URL('complete', self.registration.scope).href;
const HOME = new URL('index.html', self.registration.scope).href;
const LINKS = { 'text/html': /(?:src|href)="([^"]+)"/g, 'text/css': /url\(["']?([^"')]+)/g };

const versionOf = new Map();
let newest = null;
let updating = null;

function publishedAt(version) {
  return Number(version.slice(VERSION.length));
}

function addressOf(url) {
  const { origin, pathname } = new URL(url);
  const address = origin + pathname;
  return address === self.registration.scope ? HOME : address;
}

async function completeVersions() {
  const names = (await caches.keys()).filter((name) => name.startsWith(VERSION));
  const complete = await Promise.all(names.map((name) => caches.match(COMPLETE, { cacheName: name })));
  return names.filter((_, i) => complete[i]).sort((a, b) => publishedAt(a) - publishedAt(b));
}

function newestVersion() {
  newest ||= completeVersions().then((versions) => versions.at(-1));
  return newest;
}

async function versionFor(event) {
  if (event.request.mode === 'navigate') {
    const version = await newestVersion();
    versionOf.set(event.resultingClientId, version);
    return version;
  }
  const opened = versionOf.get(event.clientId);
  return opened && await caches.has(opened) ? opened : newestVersion();
}

function alwaysAsked(file) {
  const headers = new Headers(file.headers);
  headers.set('cache-control', 'no-cache');
  return new Response(file.body, { status: file.status, headers });
}

async function answer(event) {
  const version = await versionFor(event);
  if (!version) return fetch(event.request);
  const files = await caches.open(version);
  const address = addressOf(event.request.url);
  const saved = await files.match(address);
  if (saved) return saved;
  const fresh = await fetch(event.request);
  if (fresh.status !== 200) return fresh;
  const file = alwaysAsked(fresh);
  event.waitUntil(files.put(address, file.clone()));
  return file;
}

async function latestPublish() {
  const home = await fetch(HOME, { method: 'HEAD', cache: 'no-cache' });
  const published = Date.parse(home.headers.get('last-modified'));
  return home.ok && published ? VERSION + published : null;
}

function linksIn(text, type, from) {
  return Array.from(text.matchAll(LINKS[type]), (link) => new URL(link[1], from).href)
    .filter((url) => url.startsWith(self.registration.scope))
    .map(addressOf);
}

async function download(version, extras) {
  const files = await caches.open(version);
  const asked = new Set();
  async function save(address, isExtra) {
    if (asked.has(address)) return;
    asked.add(address);
    const file = await fetch(address, { cache: 'no-cache' });
    if (!file.ok) {
      if (isExtra) return;
      throw new Error(address + ' answered ' + file.status);
    }
    const type = file.headers.get('content-type').split(';')[0];
    const text = type in LINKS ? await file.clone().text() : '';
    await files.put(address, alwaysAsked(file));
    if (text) await Promise.all(linksIn(text, type, address).map((link) => save(link, false)));
  }
  await save(HOME, false);
  await Promise.all(extras.map((address) => save(address, true)));
}

async function update() {
  const version = await latestPublish();
  const complete = await completeVersions();
  if (!version || complete.includes(version)) return;
  const current = complete.at(-1);
  const extras = current ? (await (await caches.open(current)).keys()).map((file) => file.url).filter((url) => url !== COMPLETE) : [];
  try {
    await download(version, extras);
    if (await latestPublish() !== version) throw new Error('Published again during the download');
  } catch (error) {
    await caches.delete(version);
    throw error;
  }
  await (await caches.open(version)).put(COMPLETE, new Response());
  newest = Promise.resolve(version);
  await Promise.all((await caches.keys()).filter((name) => name !== version && name !== current).map((name) => caches.delete(name)));
}

function updateOnce() {
  updating ||= update().finally(() => { updating = null; });
  return updating;
}

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
  event.waitUntil(updateOnce());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range') || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(answer(event));
  if (request.mode === 'navigate') event.waitUntil(updateOnce());
});
