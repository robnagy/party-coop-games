// The main screen. It draws what every game shares, and asks the current game for the rest.
import { $, el } from './dom.js';
import { clock, freeze, frozenAt } from './clock.js';
import { TV, crewHere, endsAt, post, setState, state } from './session.js';
import { beep, hush } from './sound.js';
import { cv, takeResized } from './canvas.js';
import { askState, openTvHelp, showAway, useRemote } from './tv.js';
import { showTitle } from './title.js';
import { reloadIfChanged } from './version.js';
import { countFrame, gameStarted, skipFrame } from './timing.js';
import { LOBBY, indexPhases } from '../phases.js';

let games = [], phases = indexPhases([]), address = 0, drawn = null;
const phaseNow = () => phases.get(state.phase);

function goAway(where) {
  setState(null); told = ''; hush(); showTitle(null);
  for (const game of games) game.goAway?.();
  showAway(where);
}
$('tvhelp').onclick = () => openTvHelp(state.urls[address] || '');

// ----- Lobby -----
function drawGames(s) {
  $('games').hidden = s.phase !== LOBBY; if (s.phase !== LOBBY) return;
  const menu = games.flatMap((g) => g.menu);
  if (!$('games').children.length) $('games').append(...menu.map(({ which, name, about, players }) => {
    const b = el('button', '', 'game'), count = el('span', '', 'count'); b.type = 'button'; b.id = 'game-' + which; b.onclick = () => post('start', { which });
    count.append(el('strong', players), el('span', '', 'need')); b.append(el('b', name), count, el('span', about, 'about')); return b;
  }));
  const all = s.players.filter((p) => p.here).length, big = crewHere(s);
  menu.forEach((m, i) => {
    const least = TV && m.minOnTv ? m.minOnTv : m.min, need = least - (m.helpersCount ? all : big), b = $('games').children[i];
    b.disabled = need > 0; b.querySelector('.need').textContent = need > 0 ? 'Needs ' + need + ' more' : m.extra;
  });
}

// ----- Pause -----
let countIn = 0;
function stopCountIn() { clearInterval(countIn); countIn = 0; $('pausedtext').textContent = 'Paused'; $('resume').textContent = 'Continue (P)'; }
function togglePause() {
  if (!state || !phaseNow().pausable) return;
  if (!state.paused) { post('pause', {}); return; }
  if (countIn) { stopCountIn(); return; }
  if (!phaseNow().live) { post('resume', {}); return; }
  // The live games count in, so nobody is caught out.
  let n = 3; $('pausedtext').textContent = n; $('resume').textContent = 'Wait (P)'; beep(620, 620, .12, 'sine', .12);
  countIn = setInterval(() => { n -= 1; if (n > 0) { $('pausedtext').textContent = n; beep(620, 620, .12, 'sine', .12); } else { stopCountIn(); post('resume', {}); } }, 1000);
}
function pauseState(s) {
  const was = !$('pausedcover').hidden, { pausable } = phaseNow(); $('pausedcover').hidden = !s.paused;
  $('pause').hidden = !pausable; $('pause').textContent = s.paused ? 'Continue (P)' : 'Pause (P)';
  if (s.paused && !was) { stopCountIn(); for (const game of games) game.pausedNow?.(s); if (document.activeElement) document.activeElement.blur(); }
  if (!s.paused) stopCountIn();
  if (s.paused) $('next').disabled = true;
  $('skip').disabled = s.paused;
}
$('pausestop').onclick = () => $('alt').click();
$('pause').onclick = $('resume').onclick = (e) => { e.currentTarget.blur(); togglePause(); };
addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); togglePause(); } });
if (TV) useRemote(togglePause);
// Switching away from this tab would leave a live game on its own.
document.addEventListener('visibilitychange', () => { if (document.hidden && state && !state.paused && phaseNow().live) post('pause', {}); });

// ----- The page around the game -----
$('other').onclick = () => { address = (address + 1) % state.urls.length; render(); };
function status() {
  const s = state; if (!s) return;
  const left = endsAt ? Math.max(0, Math.ceil((endsAt - clock()) / 1000)) + ' seconds left' : '', here = s.players.filter((p) => p.here).length;
  const text = s.paused ? 'Paused' : s.phase === LOBBY ? (!here ? 'Nobody has joined yet.' : here + ' joined. Pick a game.') : phaseNow().game.status(s, left);
  if ($('status').textContent !== text) $('status').textContent = text;
}
// A game describes a button as { label, click, disabled }, or gives nothing to leave it out.
function button(id, b) {
  $(id).hidden = !b; if (!b) return;
  $(id).textContent = b.label; $(id).onclick = b.click; $(id).disabled = !!b.disabled;
}
function personLine(s, p, game) {
  const li = el('li', '', p.here ? '' : 'away');
  li.append(el('span', p.name + (p.here ? '' : ' (away)'), 'name'));
  if (p.helper) li.append(tag('★ Helper', '#ffc23d', true));
  if (state.phase === LOBBY && !p.helper) {
    const admin = tag('Admin', '#ffc23d', p.admin, 'button'); admin.classList.add('admin'); admin.setAttribute('aria-pressed', p.admin);
    admin.title = p.admin ? 'Stop ' + p.name + ' using this screen from their phone' : 'Let ' + p.name + ' use this screen from their phone';
    admin.onclick = () => post('admin', { key:p.key, on:!p.admin }); li.append(admin);
  }
  const kick = el('button', '✕', 'kick'); kick.setAttribute('aria-label', 'Remove ' + p.name); kick.title = 'Remove ' + p.name;
  kick.onclick = () => post('remove', { key:p.key }); li.append(kick);
  if (game?.personTags) li.append(...game.personTags(s, p));
  return li;
}
export function tag(text, color, on, kind = 'span') { const c = el(kind, text, on ? 'job on' : 'job'); c.style.setProperty('--c', color); return c; }
function render() {
  const s = state, { game, live, over } = phaseNow(), lobby = s.phase === LOBBY;
  document.body.className = lobby ? 'lobby' : live ? 'arcade' : game.bodyClass?.(s) || '';
  if (address >= s.urls.length) address = 0;
  const url = s.urls[address] || '';
  // The address is in the picture's own address too, so the browser fetches a new code when it changes.
  if (drawn !== url) { $('qr').src = '/host/qr?n=' + address + '&url=' + encodeURIComponent(url); drawn = url; }
  $('url').textContent = url || 'No wifi address found. Connect to wifi.';
  $('other').hidden = s.urls.length < 2 || !lobby;
  showTitle(game);
  $('title').textContent = lobby ? 'Scan to join' : game.title(s);
  $('answers').replaceChildren(...(game?.cards?.(s) || []));
  button('next', game?.nextButton?.(s)); button('skip', game?.secondButton?.(s));
  const stop = over ? { label:'Choose another game', click:() => post('lobby', {}) } : game?.stopButton?.(s);
  button('alt', stop); $('pausestop').hidden = over || !stop; $('pausestop').textContent = stop ? stop.pausedLabel || stop.label : '';
  const end = game?.endButton?.(s); $('end').textContent = end ? end.label : ''; $('end').onclick = end ? end.click : null;
  if (live) cv.setAttribute('aria-label', game.menu[0].name + ' game');
  $('controls').hidden = lobby; drawGames(s); $('away').hidden = true; $('tvhelp').hidden = TV || !lobby;
  $('people').replaceChildren(...(game?.rank?.(s) || s.players).map((p) => personLine(s, p, game)));
  // Every game hears about every change, so a game that just ended can clear up.
  for (const each of games) each.update?.(s);
  pauseState(s); status(); tellButtons();
}

// ----- Admins -----
// An admin's phone shows the same buttons as this screen, and this screen presses them.
let told = '', telling = false;
const labelOf = (b) => (b.querySelector('b') || b).textContent.replace(' (P)', '');
const buttonsNow = () => (state.phase === LOBBY ? [...$('games').children] : ['next', 'skip', 'alt', 'end', 'pause'].map($)).filter((b) => !b.hidden && b.textContent);
// One message at a time, so an older list can't arrive last.
async function tellButtons() {
  if (telling || !state) return;
  const list = buttonsNow().map((b) => ({ id:b.id, label:labelOf(b), disabled:b.disabled })), key = JSON.stringify(list);
  if (key === told) return;
  told = key; telling = true; await post('buttons', { list }); telling = false;
  tellButtons();
}
function press({ id, label }) { buttonsNow().find((b) => b.id === id && labelOf(b) === label)?.click(); }

// Each game beeps for its own countdown, at most once for every second.
let lastBeat = '';
function beat() {
  if (!state || !endsAt) return;
  const left = Math.ceil((endsAt - clock()) / 1000), key = endsAt + ':' + left;
  if (left < 1 || key === lastBeat) return;
  lastBeat = key; phaseNow().game?.beat?.(left);
}
let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  const resized = takeResized();
  if (!state || (state.paused && !resized)) { skipFrame(); return; }
  const from = performance.now();
  phaseNow().game?.frame?.(dt, !frozenAt);
  if (TV && phaseNow().live && !frozenAt) countFrame(t, performance.now() - from); else skipFrame();
}

export function start(list) {
  games = list; phases = indexPhases(games);
  requestAnimationFrame(frame); setInterval(beat, 100);
  const stream = new EventSource('/host/events');
  reloadIfChanged(stream);
  stream.onopen = () => { told = ''; };
  stream.onmessage = (e) => {
    const data = JSON.parse(e.data);
    if (data.ask !== undefined) { askState(data.ask); return; }
    if (data.away) { goAway(data.away); return; }
    if (data.phase) { freeze(data.paused); if (data.paused) hush(); const was = state && phaseNow().live; setState(data); if (!was && phaseNow().live) gameStarted(); render(); return; }
    if (data.press) { if (state) press(data.press); return; }
    // Small messages in between, such as a button press, go straight to the game.
    if (state) phaseNow().game?.message?.(data);
  };
  stream.onerror = () => {
    // After the game restarts, a TV has to be allowed again.
    if (TV && stream.readyState === 2) { setTimeout(() => location.replace('/tv'), 3000); return; }
    $('status').textContent = TV ? "Can't reach the laptop. Is it on, with the game running?" : 'The game has stopped. Check the terminal window.';
  };
  setInterval(() => { if (stream.readyState === 1) status(); }, 250);
}
