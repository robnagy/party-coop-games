// Plays each game with scripted phones and makes the README pictures: a main screen with a phone in front.
// Usage: node take.mjs [--from <commit> | --from working] [names]
// Each game says how to reach a good moment in games/<id>/testing/picture.mjs.
// The pictures go to a new temporary folder. Needs Node.js 22 and chrome-headless-shell.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const args = process.argv.slice(2), at = args.indexOf('--from'), from = at < 0 ? 'HEAD' : args.splice(at, 2)[1];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findBrowser() {
  if (process.env.HEADLESS_SHELL) return process.env.HEADLESS_SHELL;
  const found = [];
  const look = (dir, depth) => {
    if (depth < 0 || !fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, e.name);
      if (e.isDirectory()) look(file, depth - 1);
      else if (/^(chrome-)?headless[-_]shell(\.exe)?$/.test(e.name)) found.push(file);
    }
  };
  for (const dir of ['.cache/puppeteer/chrome-headless-shell', 'Library/Caches/ms-playwright', '.cache/ms-playwright', 'AppData/Local/ms-playwright']) look(path.join(os.homedir(), dir), 3);
  if (!found.length) throw new Error('chrome-headless-shell was not found. Set HEADLESS_SHELL to its path.');
  return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
}

const recipes = [];
for (const id of fs.readdirSync(path.join(ROOT, 'games')).sort()) {
  const file = path.join(ROOT, 'games', id, 'testing/picture.mjs');
  if (fs.existsSync(file)) recipes.push((await import(pathToFileURL(file))).default);
}
const names = args.length ? args : ['lobby', ...recipes.map((r) => r.name)];
for (const name of names) if (name !== 'lobby' && !recipes.some((r) => r.name === name)) throw new Error(`There is no picture called "${name}". Choose from: lobby, ${recipes.map((r) => r.name).join(', ')}.`);

// The pictures are public, so the copy shows a made-up address.
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'party-shots-')), app = path.join(work, 'app'), out = path.join(work, 'pictures');
fs.mkdirSync(app); fs.mkdirSync(out);
if (from === 'working') for (const name of ['party-game.js', 'package.json', 'platform', 'games', 'tests']) fs.cpSync(path.join(ROOT, name), path.join(app, name), { recursive: true });
else { execFileSync('git', ['-C', ROOT, 'archive', '-o', path.join(work, 'app.tar'), from]); execFileSync('tar', ['-xf', path.join(work, 'app.tar'), '-C', app]); }
function change(file, before, after) {
  const full = path.join(app, file), code = fs.readFileSync(full, 'utf8');
  if (!code.includes(before)) throw new Error(`${file} no longer contains: ${before}`);
  fs.writeFileSync(full, code.replace(before, () => after));
}
change('platform/server/network.js', 'function findUrls() {', "function findUrls() {\n  return ['http://192.168.1.20:3000'];");
for (const recipe of recipes) if (names.includes(recipe.name)) for (const edit of recipe.changes || []) change(...edit);
const { startServer } = await import(pathToFileURL(path.join(app, 'tests/play.js')));

// ----- The browser -----
const chrome = spawn(findBrowser(), ['--remote-debugging-port=0', `--user-data-dir=${path.join(work, 'profile')}`, '--hide-scrollbars', '--mute-audio', 'about:blank']);
const address = await new Promise((resolve, reject) => {
  let text = '';
  chrome.stderr.on('data', (d) => { text += d; const m = /ws:\/\/\S+/.exec(text); if (m) resolve(m[0]); });
  chrome.on('error', reject).on('exit', () => reject(new Error(`The browser stopped: ${text}`)));
});
const socket = new WebSocket(address), replies = new Map();
await new Promise((resolve) => { socket.onopen = resolve; });
socket.onmessage = (e) => { const m = JSON.parse(e.data); replies.get(m.id)?.(m); replies.delete(m.id); };
let sent = 0;
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++sent;
  replies.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
  socket.send(JSON.stringify({ id, method, params, sessionId }));
});
async function openTab(url, width, height, scale) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: width < 500 }, sessionId);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
  await send('Page.navigate', { url }, sessionId);
  await wait(900);
  return {
    run: async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)).result.value,
    shot: async (options = { format: 'png' }) => (await send('Page.captureScreenshot', options, sessionId)).data,
    close: () => send('Target.closeTarget', { targetId }),
  };
}

// ----- Playing -----
const cleanUp = [];
async function party(names) {
  const server = await startServer({ after: (f) => cleanUp.push(f) }, { root: app });
  // Mia's phone is a real page. The others only talk to the server.
  const phone = await openTab(`${server.base}/`, 390, 780, 2);
  await phone.run(`document.querySelector('main input').value = 'Mia'; document.querySelector('main form button').click()`);
  await wait(400);
  const others = [];
  for (const name of names) others.push(await server.join(name));
  const main = await openTab(`${server.base.replace('127.0.0.1', 'localhost')}/host`, 1280, 800, 1.5);
  return { main, phone, others, state: () => server.host.state, start: (which) => server.host.post('start', { which }), host: server.host.post,
    both: async () => ({ main: await main.shot(), phone: await phone.shot() }) };
}
// Taps a button on Mia's phone, found by the start of its text.
const tap = (phone, text) => phone.run(`(() => {
  const b = [...document.querySelectorAll('main button')].find((x) => !x.disabled && x.textContent.trim().startsWith(${JSON.stringify(text)})), o = { bubbles: true, cancelable: true, pointerId: 1 };
  if (!b) return false;
  b.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', o)), 60); b.click();
  return true;
})()`);
async function until(check, what) {
  for (const end = Date.now() + 40000; Date.now() < end; await wait(100)) { const found = await check(); if (found) return found; }
  throw new Error(`Waited 40 seconds for ${what}.`);
}
// The live games look different every time, so these give several pictures to choose from.
async function frames({ main }, phone, count, gap) {
  const list = [];
  for (let i = 0; i < count; i++) { list.push({ main: await main.shot(), phone }); await wait(gap); }
  return list;
}

const lobby = { name: 'lobby', background: '#cfe0dc', play: async () => [await (await party(['Leo', 'Zara', 'Sam', 'Noor', 'Finn'])).both()] };

async function save(name, background, { main, phone }) {
  const file = path.join(work, `${name}.html`);
  fs.writeFileSync(file, `<style>* { box-sizing:border-box } body { margin:0; height:700px; background:${background}; position:relative; overflow:hidden } img { position:absolute; border:solid #10182c; box-shadow:0 14px 34px #0006 }
    .main { left:40px; top:40px; width:992px; border-width:6px; border-radius:14px } .phone { right:36px; bottom:32px; width:236px; border-width:8px; border-radius:30px }</style>
    <img class="main" src="data:image/png;base64,${main}"><img class="phone" src="data:image/png;base64,${phone}">`);
  const tab = await openTab(pathToFileURL(file).href, 1200, 700, 1);
  fs.writeFileSync(path.join(out, `${name}.webp`), Buffer.from(await tab.shot({ format: 'webp', quality: 86 }), 'base64'));
  await tab.close();
}

let failed = false;
try {
  const results = await Promise.allSettled(names.map(async (name) => {
    const { background, play } = [lobby, ...recipes].find((r) => r.name === name), list = await play({ party, tap, until, wait, frames });
    for (const [i, picture] of list.entries()) await save(list.length > 1 ? `${name}-${i + 1}` : name, background, picture);
  }));
  results.forEach((r, i) => { if (r.status === 'rejected') { failed = true; console.error(`${names[i]}: ${r.reason.message}`); } });
  console.log(out);
} finally {
  for (const f of cleanUp) await f();
  socket.close();
  chrome.removeAllListeners('exit').kill();
}
process.exit(failed ? 1 : 0);
