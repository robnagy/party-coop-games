// The main screen's buttons, in the settings of a player who is an admin.
import { $, el } from './dom.js';
import { post } from './link.js';

let shown = '', latest, busy = false;
// The buttons stay locked for a moment, so a double tap can't press the one that comes next.
async function ask(action, data) {
  busy = true;
  for (const b of $('admin').querySelectorAll('button')) b.disabled = true;
  const out = await post(action, data);
  $('adminnote').textContent = out.error || '';
  setTimeout(() => { busy = false; shown = ''; drawAdmin(latest); }, 600);
  return out;
}
export function drawAdmin(admin) {
  latest = admin;
  const key = JSON.stringify(admin) || 'none';
  if (busy || key === shown) return;
  shown = key;
  $('admin').hidden = !admin; $('fxopen').textContent = admin ? 'Controls' : 'Settings';
  if (!admin) return;
  $('adminbuttons').replaceChildren(...admin.buttons.map(({ id, label, disabled }) => el('button', label, { type:'button', disabled, onclick:async () => {
    const out = await ask('press', { button:id, label });
    // Pausing keeps the box open, because Continue is the next thing to tap.
    if (!out.error && label !== 'Pause') $('fx').close();
  } })));
  $('adminkick').hidden = !admin.people.length;
  $('adminpeople').replaceChildren(...admin.people.map((p) => el('button', 'Remove ' + p.name, { type:'button', className:'plain', onclick:() => ask('kick', { key:p.key }) })));
}
