// Plays each game with scripted phones and makes the README pictures: a main screen with a phone in front.
// Usage: node take.mjs [--from <commit> | --from working] [lobby spaceship dodge-duel poker write-and-vote feed-the-monster]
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

// The pictures are public, so the copy shows a made-up address. The prompt is fixed, because the answers below belong to it.
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'party-shots-')), app = path.join(work, 'app'), out = path.join(work, 'pictures');
fs.mkdirSync(app); fs.mkdirSync(out);
if (from === 'working') for (const name of ['party-game.js', 'package.json', 'platform', 'games', 'tests']) fs.cpSync(path.join(ROOT, name), path.join(app, name), { recursive: true });
else { execFileSync('git', ['-C', ROOT, 'archive', '-o', path.join(work, 'app.tar'), from]); execFileSync('tar', ['-xf', path.join(work, 'app.tar'), '-C', app]); }
function change(file, before, after) {
  const full = path.join(app, file), code = fs.readFileSync(full, 'utf8');
  if (!code.includes(before)) throw new Error(`${file} no longer contains: ${before}`);
  fs.writeFileSync(full, code.replace(before, () => after));
}
change('platform/server/network.js', 'export const urls = findUrls();', "export const urls = ['http://192.168.1.20:3000'];");
change('games/prompts/server/index.js', 'deck = shuffle(PROMPTS)', "deck = ['The least useful superpower']");
const { startServer } = await import(pathToFileURL(path.join(app, 'tests/play.js')));
const { FOODS } = await import(pathToFileURL(path.join(app, 'games/monster/foods.js')));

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

const games = {
  lobby: ['#cfe0dc', async () => [await (await party(['Leo', 'Zara', 'Sam', 'Noor', 'Finn'])).both()]],
  spaceship: ['#26365c', async () => {
    const p = await party(['Leo', 'Zara', 'Sam']);
    await p.start('ship');
    let seq = 0;
    const loop = setInterval(() => {
      seq += 1;
      for (const o of p.others) o.post('hold', { seq, held: o.state.jobs.filter((j) => j === 'laser' || j === 'shield' || (j === 'thrust' && seq % 6 < 2) || (j === 'left' && seq % 9 < 1)) }).catch(() => {});
    }, 200);
    await wait(8200);
    const list = await frames(p, await p.phone.shot(), 8, 2200);
    clearInterval(loop);
    return list;
  }],
  'dodge-duel': ['#f3c98d', async () => {
    const p = await party(['Leo']);
    await p.start('run');
    await wait(7500);
    const phone = await p.phone.shot(), presses = { jump: 0, shoot: 0 };
    let seq = 0;
    const loop = setInterval(() => {
      seq += 1; if (seq % 4 === 0) presses.jump += 1; if (seq % 3 === 0) presses.shoot += 1;
      p.others[0].post('hold', { seq, held: [], presses }).catch(() => {});
      if (seq % 5 === 0) tap(p.phone, 'Jump').catch(() => {});
    }, 220);
    const list = await frames(p, phone, 8, 1100);
    clearInterval(loop);
    return list;
  }],
  // Leo bets on the first three cards, Noor raises, and the picture is Mia's turn. It starts again until Mia's hand uses a card
  // on the table and one of their own, so the phone outlines both.
  poker: ['#0b3f34', async () => {
    const p = await party(['Leo', 'Zara', 'Sam', 'Noor']);
    await p.start('poker');
    return until(async () => {
      const now = p.state().poker, turn = now?.stage === 'play' && now.seats.find((s) => s.turn);
      if (now?.stage === 'start') await p.host('pokernext', { stage: 'start' });
      if (!turn) return null;
      if (turn.name === 'Mia') {
        if (now.board.length < 3) { if (!await tap(p.phone, 'Check')) await tap(p.phone, 'Call'); return null; }
        await wait(900);
        if (await p.phone.run(`!!document.querySelector('.board .lit') && !!document.querySelector('.mine .lit')`)) return [await p.both()];
        await p.host('pokerstop'); await p.start('poker');
        return null;
      }
      const other = p.others.find((o) => o.state.name === turn.name), { options, move } = other.state.poker;
      const amount = now.board.length === 3 && { Leo: 40, Noor: 120 }[turn.name];
      if (options) await other.post('poker', { move: amount ? 'raise' : options.owed ? 'call' : 'check', amount, turn: move });
      return null;
    }, "a good hand for Mia in poker");
  }],
  'write-and-vote': ['#f0d9a4', async () => {
    const p = await party(['Leo', 'Zara', 'Sam']);
    await p.start('prompts');
    await wait(600);
    await p.phone.run(`document.querySelector('main textarea, main input').value = 'Always knowing what time it is in Belgium'; document.querySelector('main form button').click()`);
    const answers = ['Turning invisible, but only when nobody is looking', 'Talking to furniture, but only in Latin', 'Flying at walking speed, two inches off the ground'];
    for (const [i, o] of p.others.entries()) await o.post('answer', { turn: o.state.prompts.turn, text: answers[i] });
    await until(() => p.state().phase === 'vote', 'the vote');
    await wait(700);
    return [await p.both()];
  }],
  // Skips drawings until Mia can choose "snowman", then draws one with her phone's own buttons.
  'draw-and-guess': ['#c9d8f0', async () => {
    const p = await party(['Leo', 'Zara', 'Sam', 'Noor']);
    await p.start('sketch');
    await until(async () => {
      for (let i = 0; i < 10; i++) {
        const { phase, sketch } = p.state();
        if (phase === 'sketchover') await p.start('sketch');
        else if (phase === 'choose' && sketch.drawer === 'Mia' && await tap(p.phone, 'snowman')) return true;
        else if (sketch) await p.host('sketchnext', { n: sketch.n, phase });
        await wait(15);
      }
      return false;
    }, 'the word snowman');
    await until(() => p.state().phase === 'sketch', 'the drawing');
    const circle = (x, y, r) => Array.from({ length: 41 }, (_, i) => [x + r * Math.sin(i * Math.PI / 20), y - r * Math.cos(i * Math.PI / 20)]);
    // Each line is a colour, a size and its points.
    const lines = [[5, 2, [[0, .95], [1, .95]]], [0, 1, circle(.5, .7, .21)], [0, 1, circle(.5, .37, .13)], [0, 2, [[.42, .2], [.58, .2]]], [0, 2, [[.44, .13], [.56, .13]]], [0, 1, [[.36, .24], [.64, .24]]],
      [0, 1, [[.45, .34], [.45, .34]]], [0, 1, [[.55, .34], [.55, .34]]], [2, 1, [[.5, .39], [.61, .41]]], [7, 1, [[.31, .62], [.12, .48]]], [7, 1, [[.69, .62], [.88, .46]]], [1, 2, [[.41, .5], [.59, .5]]],
      [0, 1, [[.5, .64], [.5, .64]]], [0, 1, [[.5, .74], [.5, .74]]]];
    await p.phone.run(`(() => {
      const canvas = document.querySelector('canvas'), box = canvas.getBoundingClientRect(), buttons = document.querySelectorAll('.pens button');
      const send = (type, [x, y]) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: box.x + x * box.width, clientY: box.y + y * box.height }));
      for (const [color, size, points] of ${JSON.stringify(lines)}) {
        buttons[color].click(); buttons[10 + size].click();
        send('pointerdown', points[0]); for (const at of points) send('pointermove', at); send('pointerup', points.at(-1));
      }
    })()`);
    const { n } = p.state().sketch;
    for (const [i, text] of ['ghost', 'a penguin', 'snoman', 'snowman'].entries()) await p.others[i].post('guess', { n, text });
    await until(() => p.state().sketch.guesses.length === 4, 'the guesses');
    await wait(900);
    return [await p.both()];
  }],
  // The fourth order is for three things. The picture is just after the first bite.
  'feed-the-monster': ['#f4c9b4', async () => {
    const p = await party(['Leo', 'Zara']);
    await p.start('monster');
    await until(async () => {
      const { monster } = p.state();
      if (!monster?.order) return false;
      const [part] = monster.order.parts, fits = (f) => (!part.kind || FOODS[f].kind === part.kind) && (!part.color || FOODS[f].color === part.color);
      const food = Object.keys(FOODS).find(fits), owner = p.others.find((o) => o.state.monster?.foods.includes(food));
      if (monster.n === 4) await wait(1500);
      if (owner) await owner.post('feed', { food });
      else await p.phone.run(`fetch('/api/feed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: localStorage.getItem('party-id'), food: '${food}' }) }).then((r) => r.ok)`);
      await wait(900);
      return monster.n === 4;
    }, 'the fourth order');
    return [await p.both()];
  }],
};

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
  const names = args.length ? args : Object.keys(games);
  for (const name of names) if (!games[name]) throw new Error(`There is no picture called "${name}". Choose from: ${Object.keys(games).join(', ')}.`);
  const results = await Promise.allSettled(names.map(async (name) => {
    const [background, play] = games[name], list = await play();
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
