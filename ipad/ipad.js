const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: pause } = require('node:timers/promises');

const ROOT = path.join(__dirname, '..');
const NAME = "Aria's Playroom check";
const MODEL = 'iPad (A16)';
const PROOF = path.join(ROOT, 'ipad-proof');
const BUILD = path.join(os.tmpdir(), 'arias-playroom-ipad');
const PROBE = '<head><script>' + fs.readFileSync(path.join(__dirname, 'page-probe.js'), 'utf8') + '</script>';
const ANSWER_WITHIN_MS = 60000;
const HANDS_READY_WITHIN_MS = 300000;
const SETTLE_WITHIN_MS = 600000;
const SETTLED_LOAD = 20;
const LEFT_OFF = [
  'PosterBoard', 'chronod', 'liveactivitiesd', 'weatherd', 'newsd', 'tipsd',
  'healthd', 'healthappd', 'healthcontentd', 'healtheventsd', 'healthrecordsd', 'finhealthd', 'fitnesscoachingd', 'fitnessintelligenced', 'sleepd',
  'email.maild', 'icloudmailagent', 'calaccessd', 'remindd', 'homed', 'passd', 'financed', 'gamed', 'findmy.findmylocated',
  'photoanalysisd', 'mediaanalysisd', 'mediaanalysisd.service', 'assetsd', 'avatarsd',
  'assistantd', 'assistant_cdmd', 'assistant_service', 'siriactionsd', 'siriinferenced', 'siriknowledged', 'suggestd', 'parsecd',
  'intelligencecontextd', 'intelligenceflowd', 'intelligenceplatformd', 'intelligencetasksd', 'generativeexperiencesd', 'modelcatalogd', 'textunderstandingd',
  'spotlightknowledged', 'spotlightknowledged.updater', 'corespotlightservice', 'amsengagementd', 'appstored', 'itunesstored', 'triald'
];
const KINDS = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2'
};

function simctl(...args) {
  return execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function newestIos() {
  const able = JSON.parse(simctl('list', 'runtimes', '--json')).runtimes.filter(function (runtime) {
    return runtime.isAvailable && runtime.supportedDeviceTypes.some(function (type) { return type.name === MODEL; });
  });
  if (!able.length) throw new Error('Xcode has no iOS simulator that can be an ' + MODEL + '.');
  return able.sort(function (a, b) { return b.version.localeCompare(a.version, 'en', { numeric: true }); })[0];
}

function devicesByIos() {
  return Object.entries(JSON.parse(simctl('list', 'devices', '--json')).devices);
}

function findIpad() {
  const byIos = devicesByIos();
  const ios = newestIos();
  let kept = null;
  byIos.forEach(function ([runtime, devices]) {
    devices.filter(function (device) { return device.name === NAME; }).forEach(function (device) {
      if (runtime === ios.identifier && !kept) kept = device;
      else simctl('delete', device.udid);
    });
  });
  if (kept) return { udid: kept.udid, data: kept.dataPath, isNew: !kept.lastUsedAt };
  const model = ios.supportedDeviceTypes.find(function (type) { return type.name === MODEL; });
  return { udid: simctl('create', NAME, model.identifier, ios.identifier).trim(), isNew: true };
}

function refuseASecondSimulator() {
  const running = devicesByIos().flatMap(function ([, devices]) { return devices; }).filter(function (device) { return device.state !== 'Shutdown'; });
  if (running.length) {
    throw new Error('A simulator is already running (' + running.map(function (device) { return device.name; }).join(', ')
      + '), and this Mac runs one at a time. Try again once it is shut down.');
  }
}

async function letItSettle() {
  const end = Date.now() + SETTLE_WITHIN_MS;
  do await pause(10000);
  while (os.loadavg()[0] > SETTLED_LOAD && Date.now() < end);
}

function clearAway(...parts) {
  fs.rmSync(path.join(...parts), { recursive: true, force: true });
}

async function startUp({ udid, data, isNew }) {
  if (!isNew) ['Safari', 'WebClips'].forEach(function (left) { clearAway(data, 'Library', left); });
  simctl('bootstatus', udid, '-b');
  if (isNew) {
    LEFT_OFF.forEach(function (job) { simctl('spawn', udid, 'launchctl', 'disable', 'system/com.apple.' + job); });
    simctl('shutdown', udid);
    simctl('bootstatus', udid, '-b');
  }
  if (isNew) await letItSettle();
}

function within(ms, what, promise) {
  let timer;
  return Promise.race([promise, new Promise(function (_, reject) {
    timer = setTimeout(function () { reject(new Error('Nothing within ' + ms / 1000 + ' s: ' + what)); }, ms).unref();
  })]).finally(function () { clearTimeout(timer); });
}

function createPost() {
  const boxes = new Map();
  const answers = new Map();
  let lastId = 0;

  function boxOf(who) {
    if (!boxes.has(who)) boxes.set(who, { orders: [], reader: null });
    return boxes.get(who);
  }

  function deliver(box) {
    if (!box.reader || !box.orders.length) return;
    box.reader.end(JSON.stringify(box.orders.shift()));
    box.reader = null;
  }

  return {
    read: function (who, response) {
      const box = boxOf(who);
      box.reader = response;
      response.on('close', function () { if (box.reader === response) box.reader = null; });
      deliver(box);
    },
    letGo: function (who) {
      const box = boxOf(who);
      box.orders.push({ letGo: true });
      deliver(box);
    },
    answer: function (id, body) {
      answers.get(id)?.(body);
      answers.delete(id);
    },
    ask: function (who, order, ms = ANSWER_WITHIN_MS) {
      const id = String(lastId += 1);
      const box = boxOf(who);
      const answered = new Promise(function (resolve) { answers.set(id, resolve); });
      box.orders.push({ ...order, id });
      deliver(box);
      return within(ms, JSON.stringify(order).slice(0, 200), answered);
    }
  };
}

function bodyOf(request) {
  return new Promise(function (resolve) {
    const parts = [];
    request.on('data', function (part) { parts.push(part); });
    request.on('end', function () { resolve(Buffer.concat(parts)); });
  });
}

function serve(post, onArrival) {
  const server = http.createServer(async function (request, response) {
    const { pathname } = new URL(request.url, 'http://playroom');
    const [, what, who] = pathname.split('/');
    if (what === '__orders') return post.read(who, response);
    if (what === '__answer') post.answer(who, await bodyOf(request));
    else if (what === '__here') onArrival(JSON.parse(await bodyOf(request)));
    else return sendFile(pathname, response);
    return response.end();
  });
  return new Promise(function (resolve) {
    server.listen(0, '127.0.0.1', function () { resolve(server); });
  });
}

function sendFile(pathname, response) {
  const file = path.join(ROOT, decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  const kind = path.extname(file);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file)) {
    response.writeHead(404);
    return response.end();
  }
  response.writeHead(200, { 'Content-Type': KINDS[kind] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  const body = fs.readFileSync(file);
  return response.end(kind === '.html' ? body.toString().replace('<head>', PROBE) : body);
}

async function startIpad() {
  refuseASecondSimulator();
  const device = findIpad();
  const udid = device.udid;
  const post = createPost();
  const arrivals = [];
  let page = null;

  const server = await serve(post, function (arrived) {
    if (page) post.letGo(page.visit);
    page = arrived;
    arrivals.splice(0).forEach(function (resolve) { resolve(arrived); });
  });
  const home = 'http://127.0.0.1:' + server.address().port;

  await startUp(device);
  clearAway(PROOF);
  fs.mkdirSync(PROOF, { recursive: true });
  const log = fs.openSync(path.join(PROOF, 'xcodebuild.log'), 'w');
  const hands = spawn('xcodebuild', ['test', '-project', path.join(__dirname, 'Hands', 'Hands.xcodeproj'), '-scheme', 'Hands',
    '-destination', 'id=' + udid, '-derivedDataPath', BUILD], { env: { ...process.env, TEST_RUNNER_PLAYROOM: home }, stdio: ['ignore', log, log] });
  const handsGone = new Promise(function (resolve) { hands.on('exit', resolve); });

  function shutDown() {
    hands.kill();
    simctl('shutdown', udid);
  }

  async function order(what, ms) {
    const answer = JSON.parse(await Promise.race([
      post.ask('hands', what, ms),
      handsGone.then(function () { throw new Error('The simulated hands stopped. See ' + path.join(PROOF, 'xcodebuild.log')); })
    ]));
    if (answer.trouble) throw new Error(answer.trouble);
  }

  function nextPage() {
    return new Promise(function (resolve) { arrivals.push(resolve); });
  }

  async function opening(what, ms) {
    const opened = nextPage();
    await order(what, ms);
    await within(ANSWER_WITHIN_MS, 'a page opening', opened);
  }

  async function run(fn, ...args) {
    const code = '(' + fn + ')(...' + JSON.stringify(args) + ')';
    const answer = JSON.parse(await post.ask(page.visit, { code }));
    if (answer.trouble) throw new Error(answer.trouble);
    return answer.value;
  }

  function screen() {
    return run(function () {
      const sides = [screen.width, screen.height].sort(function (a, b) { return a - b; });
      return innerWidth > innerHeight ? { wide: sides[1], high: sides[0] } : { wide: sides[0], high: sides[1] };
    });
  }

  const ipad = {
    run,
    pageOpenedBy: async function (act) {
      const opened = nextPage();
      await act();
      return within(ANSWER_WITHIN_MS, 'a page opening', opened);
    },
    open: function (file) { return opening({ do: 'open', url: home + '/' + file }, HANDS_READY_WITHIN_MS); },
    reload: function () { return opening({ do: 'reload' }); },
    turn: function (to) { return order({ do: 'turn', to }); },
    touch: async function (...fingers) { return order({ do: 'touch', fingers, ...await screen() }); },
    addToHomeScreen: function () { return order({ do: 'addToHomeScreen' }); },
    openFromHomeScreen: function (name) { return opening({ do: 'openFromHomeScreen', name }); },
    screen,
    onScreen: async function (point) {
      const { high } = await screen();
      return [point[0], point[1] + high - await run(function () { return innerHeight; })];
    },
    proof: async function (name) {
      fs.writeFileSync(path.join(PROOF, name + '.png'), await post.ask('hands', { do: 'look' }));
    },
    stop: async function () {
      server.closeAllConnections();
      server.close();
      shutDown();
    }
  };
  ['SIGINT', 'SIGTERM', 'SIGHUP'].forEach(function (signal) {
    process.once(signal, function () {
      shutDown();
      process.exit(1);
    });
  });
  return ipad;
}

if (require.main === module) console.log(findIpad().udid);

module.exports = { startIpad };
