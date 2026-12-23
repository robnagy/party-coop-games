// Starts the real server on a free port, with phones and a main screen that talk to it over HTTP.
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer().on('error', reject).listen(0, () => { const { port } = probe.address(); probe.close(() => resolve(port)); });
});

function listen(port, path) {
  const screen = { state: null, messages: [], version: '' };
  const request = http.get({ host: '127.0.0.1', port, path, agent: false }, (res) => {
    let text = '';
    res.setEncoding('utf8').on('data', (chunk) => {
      text += chunk;
      for (let end; (end = text.indexOf('\n\n')) >= 0; text = text.slice(end + 2)) {
        const block = text.slice(0, end), data = /^data: (.*)$/m.exec(block)?.[1];
        if (/^event: version$/m.test(block)) { screen.version = data; continue; }
        if (!data) continue;
        const message = JSON.parse(data);
        screen.messages.push(message);
        if (message.phase) screen.state = message;
      }
    }).on('error', () => {});
  }).on('error', () => {});
  screen.disconnect = () => request.destroy();
  // Waits until check is true for the latest state, and returns that state.
  screen.until = async (check, what = check.toString()) => {
    for (const end = Date.now() + 15000; Date.now() < end; await wait(10)) if (screen.state && check(screen.state)) return screen.state;
    throw new Error(`Waited 15 seconds for: ${what}\nLast state: ${JSON.stringify(screen.state)}`);
  };
  // Waits for a message that is not a full state, such as { taps: 3 }.
  screen.message = async (check) => {
    for (const end = Date.now() + 15000; Date.now() < end; await wait(10)) { const found = screen.messages.find(check); if (found) return found; }
    throw new Error(`Waited 15 seconds for a message: ${check}`);
  };
  return screen;
}

export async function startServer(t, { root = ROOT, port } = {}) {
  port ??= await freePort();
  const child = spawn(process.execPath, ['party-game.js'], { cwd: root, env: { ...process.env, PORT: String(port), NO_OPEN: '1' } });
  const screens = [];
  const stop = async () => {
    for (const s of screens) s.disconnect();
    if (child.exitCode === null && child.signalCode === null) await new Promise((resolve) => { child.once('exit', resolve); child.kill(); });
  };
  t.after(stop);
  await new Promise((resolve, reject) => {
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => { output += d; if (output.includes('Press Ctrl+C')) resolve(); });
    child.once('exit', () => reject(new Error(`The server stopped: ${output}`)));
  });

  const base = `http://127.0.0.1:${port}`;
  const post = async (path, body) => (await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  const open = (path) => { const s = listen(port, path); screens.push(s); return s; };
  // fetch() tidies up paths such as /../, so this sends the path as it is.
  const status = (path) => new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port, path, agent: false }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject));

  const host = open('/host/events');
  host.post = (action, body = {}) => post(`/host/${action}`, body);
  await host.until((s) => s.phase === 'lobby');
  const join = async (name, options = {}) => {
    const { id, error } = await post('/api/join', { name, ...options });
    if (error) return { error };
    const phone = open(`/events?id=${id}`);
    phone.id = id;
    phone.post = (action, body = {}) => post(`/api/${action}`, { id, ...body });
    await phone.until((s) => s.name === name);
    return phone;
  };
  return { base, port, host, join, open, status, stop };
}
