// A player's phone. It draws the header, the settings and the waiting screens, and asks the current game for the rest.
import { $, el } from './dom.js';
import { id, post, setId } from './link.js';
import { buzz, flash } from './effects.js';
import { forgetHeld, letGo } from './pad.js';
import { starButton } from './helper.js';
import { drawAdmin } from './admin.js';
import { showTitle } from './title.js';
import { reloadIfChanged } from './version.js';
import { LOBBY, indexPhases } from '../phases.js';

export const main = $('main');
let phases = indexPhases([]), paused = false, stream, shown = '', endsAt = 0, clockLabel = '', myJobs = '', wasAdmin = false;

function connect() {
  if (stream) stream.close();
  stream = new EventSource('/events?id=' + encodeURIComponent(id || ''));
  reloadIfChanged(stream);
  stream.onmessage = (e) => {
    $('offline').hidden = true;
    const data = JSON.parse(e.data);
    if (data.fx === 'hit') { buzz(220); flash('#ff3b30'); return; }
    if (data.paused && !paused) letGo();
    paused = !!data.paused; $('pausedcover').hidden = !paused || !!data.helper;
    if (paused && document.activeElement) document.activeElement.blur();
    render(data);
  };
  stream.onerror = () => { $('offline').hidden = false; };
}

// ----- Pieces for the games -----
export function message(title, text) { main.append(el('h1', title), el('p', text)); }
export function errorLine() { const error = el('p', '', { className:'error' }); error.setAttribute('role', 'alert'); return error; }
export function form(title, field, label, action) {
  const f = el('form'); f.style.cssText = 'display:contents';
  const error = errorLine(), button = el('button', label);
  f.append(el('h1', title), field, button, error);
  f.onsubmit = async (e) => {
    e.preventDefault(); button.disabled = true;
    const out = await action(field.value);
    error.textContent = out.error || ''; button.disabled = false;
  };
  return f;
}
// Starts the same game again. It is locked at first, because people may still be tapping.
export function againButton(label) {
  const again = el('button', label, { disabled:true, onclick:() => post('again') });
  main.append(again); setTimeout(() => { again.disabled = false; }, 3000);
}
export function setHeader({ hidden = false, name = '', points = '', label = '', msLeft = 0 }) {
  $('top').hidden = hidden; $('who').textContent = name; $('points').textContent = points;
  clockLabel = label; endsAt = msLeft ? Date.now() + msLeft : 0; tick();
}
// Clears the screen and says true, but only when the key has changed. So typing is never interrupted.
export function needsDrawing(key, bodyClass = '') {
  if (key === shown) return false;
  shown = key; document.body.className = bodyClass; main.replaceChildren(); return true;
}
export function forgetDrawing() { shown = ''; }
export function alertPlayer() { buzz([70, 60, 70]); flash('#ffffff'); }

// ----- Settings -----
function askLeave(on) { $('sure').hidden = !on; $('leave').hidden = on; if (on) $('leaveno').focus(); }
$('fxopen').onclick = () => {
  letGo(); askLeave(false); $('renamed').textContent = ''; $('newname').value = $('who').textContent; $('fx').showModal(); $('fx').scrollTop = 0;
};
$('renameform').onsubmit = async (e) => {
  e.preventDefault(); const out = await post('rename', { name:$('newname').value });
  if (out.name) $('newname').value = out.name;
  $('renamed').textContent = out.error || 'Name saved.';
};
$('leave').onclick = () => askLeave(true); $('leaveno').onclick = () => askLeave(false);
$('leaveyes').onclick = async () => {
  const out = await post('leave');
  if (out.error) { $('renamed').textContent = out.error; askLeave(false); return; }
  setId(null); $('fx').close(); connect();
};
document.addEventListener('contextmenu', (e) => { if (document.body.className) e.preventDefault(); });

// ----- Drawing -----
function joinForm() {
  const name = el('input', null, { maxLength:16, autocomplete:'off', placeholder:'Your name' });
  name.setAttribute('aria-label', 'Your name');
  const helper = el('input', null, { type:'checkbox', id:'helper' }), row = el('label', null, { className:'check' });
  row.append(helper, el('span', 'Little helper: for a small child'));
  const f = form('Join the game', name, 'Join', async (value) => {
    const out = await post('join', { name:value, helper:helper.checked });
    if (out.id) { setId(out.id); connect(); }
    return out;
  });
  f.insertBefore(row, f.querySelector('button')); main.append(f);
}
export function waiting(s) { message("You're in, " + s.name, s.admin ? 'You can use the main screen from here: tap Controls at the top.' : 'Watch the big screen. The game starts soon.'); }
function render(s) {
  const joined = s.phase !== 'join', game = joined ? phases.get(s.phase).game : null;
  showTitle(game);
  drawAdmin(s.admin);
  if (s.admin && !wasAdmin) alertPlayer();
  wasAdmin = !!s.admin;
  main.className = game?.mainClass?.(s) || '';
  // Some screens change too often for a simple key, so the game draws those by itself.
  if (game?.drawAll?.(s)) return;
  if (s.helper) { setHeader({ hidden:true }); if (needsDrawing('helper', 'helper')) main.append(starButton()); return; }
  const jobsNow = joined ? s.jobs.join() : '';
  if (jobsNow && jobsNow !== myJobs) alertPlayer();
  myJobs = jobsNow;
  if (!joined && $('fx').open) $('fx').close();
  setHeader({ hidden:!joined, name:s.name, msLeft:s.msLeft, ...game?.header?.(s) });
  const key = JSON.stringify([s.phase, s.phase === LOBBY ? [s.name, !!s.admin] : 0, game?.key?.(s)]);
  if (!needsDrawing(key, game?.bodyClass?.(s))) return;
  forgetHeld(); scrollTo(0, 0);
  if (!joined) joinForm(); else if (!game) waiting(s); else game.draw(s);
}
function tick() { $('clock').textContent = paused ? 'Paused' : endsAt ? clockLabel + Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) + 's' : ''; }

export function start(games) {
  phases = indexPhases(games);
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) connect(); });
  connect();
}
