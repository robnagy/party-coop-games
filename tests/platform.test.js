import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer, wait } from './play.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('joining checks the name', async (t) => {
  const { host, join } = await startServer(t);
  const ann = await join('Ann');
  assert.deepEqual(await join('  '), { error: 'Type a name first.' });
  assert.deepEqual(await join('ANN'), { error: 'Someone already has that name.' });
  await join('Bob');
  assert.deepEqual(await ann.post('rename', { name: 'bob' }), { error: 'Someone already has that name.' });
  assert.deepEqual(await ann.post('rename', { name: 'Anna' }), { name: 'Anna' });
  await host.until((s) => s.players.map((p) => p.name).join() === 'Anna,Bob');
});

test('a removed player is sent back to the join page', async (t) => {
  const { host, join } = await startServer(t);
  const ann = await join('Ann');
  const { players: [{ key }] } = await host.until((s) => s.players.length === 1);
  assert.notEqual(key, ann.id, 'the main screen never gets the secret id of a phone');
  await host.post('remove', { key });
  await ann.until((s) => s.phase === 'join');
  assert.deepEqual(await ann.post('rename', { name: 'Ann' }), { error: 'You are no longer in the game.' });
});

test('every script that the two pages load is there, and server files are not', async (t) => {
  const { base, status } = await startServer(t);
  const todo = [], seen = new Set();
  const follow = (code, from) => { for (const [, to] of code.matchAll(/^import .*?['"](.+?)['"];?$/gm)) todo.push(new URL(to, from).href); };
  for (const page of ['/', '/host']) {
    const res = await fetch(base + page);
    assert.equal(res.status, 200);
    follow(await res.text(), base + page);
  }
  while (todo.length) {
    const url = todo.pop();
    if (seen.has(url)) continue;
    seen.add(url);
    const res = await fetch(url);
    assert.equal(res.status, 200, url);
    follow(await res.text(), url);
  }
  assert.ok(seen.size > 20, `found only ${seen.size} scripts`);
  for (const file of ['/platform/server/state.js', '/games/poker/server/rules.js', '/package.json', '/party-game.js', '/platform/browser/../../package.json', '/platform/%2e%2e/party-game.js']) assert.equal(await status(file), 404, file);
});

test('pausing stops the clock', async (t) => {
  const { host, join } = await startServer(t);
  for (const name of ['Ann', 'Bob', 'Cat']) await join(name);
  await host.post('start', { which: 'prompts' });
  await host.until((s) => s.phase === 'write');
  await host.post('pause');
  const { msLeft } = await host.until((s) => s.paused);
  await wait(400);
  await host.post('resume');
  const after = await host.until((s) => !s.paused);
  assert.ok(Math.abs(after.msLeft - msLeft) < 100, `${msLeft} then ${after.msLeft}`);
});

test('the version changes only when the code does', async (t) => {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'party-'));
  t.after(() => fs.rmSync(copy, { recursive: true }));
  for (const name of ['party-game.js', 'package.json', 'platform', 'games']) fs.cpSync(path.join(ROOT, name), path.join(copy, name), { recursive: true });
  const versionNow = async () => {
    const { host, join, stop } = await startServer(t, { root: copy });
    const phone = await join('Ann');
    assert.match(host.version, /^[0-9a-f]{12}$/);
    assert.equal(phone.version, host.version);
    await stop();
    return host.version;
  };
  const first = await versionNow();
  assert.equal(await versionNow(), first);
  fs.appendFileSync(path.join(copy, 'games/ship/browser/phone.js'), '\n');
  assert.notEqual(await versionNow(), first);
});

test('an open page reloads only when the version changes', async (t) => {
  let reloads = 0;
  globalThis.location = { reload: () => { reloads += 1; } };
  t.after(() => { delete globalThis.location; });
  const { reloadIfChanged } = await import('../platform/browser/version.js');
  const connect = (version) => { const stream = new EventTarget(); reloadIfChanged(stream); stream.dispatchEvent(Object.assign(new Event('version'), { data: version })); };
  connect('one');
  connect('one');
  assert.equal(reloads, 0);
  connect('two');
  assert.equal(reloads, 1);
});

test('the browser tab names the game that is on', async (t) => {
  globalThis.document = { title: '' };
  t.after(() => { delete globalThis.document; });
  const { showTitle } = await import('../platform/browser/title.js');
  const { default: poker } = await import('../games/poker/game.js');
  showTitle(poker);
  assert.equal(document.title, 'Poker · Party games');
  showTitle(null);
  assert.equal(document.title, 'Party games');
});
