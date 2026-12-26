// Moving the game between the laptop and a TV.
import { $ } from './dom.js';
import { post } from './session.js';

let askCode = '';
export function askState(ask) {
  askCode = ask ? ask.code : ''; $('askcode').textContent = askCode;
  if (ask && !$('askbox').open) { if ($('tvbox').open) $('tvbox').close(); $('askbox').showModal(); } else if (!ask && $('askbox').open) $('askbox').close();
}
$('askyes').onclick = () => post('tvanswer', { code:askCode, yes:true }); $('askno').onclick = () => post('tvanswer', { code:askCode, yes:false });
$('askbox').oncancel = () => post('tvanswer', { code:askCode, yes:false });
$('takeover').onclick = () => post('takeover', {});
// The iPad app opens the page with #ipad. The iPad stays on while the TV shows the game, so a still picture could mark its screen.
const IPAD = location.hash === '#ipad', SAVER_AFTER = 60000;
let saverTimer = 0;
function waitForSaver() {
  clearTimeout(saverTimer); $('saver').hidden = true;
  if (IPAD) saverTimer = setTimeout(() => { $('saver').hidden = false; }, SAVER_AFTER);
}
// A click, not pointerdown, so the tap that wakes the screen can't also press the button underneath.
$('saver').onclick = waitForSaver;
export function openTvHelp(url) { $('tvurl').textContent = url + '/tv'; $('tvbox').showModal(); }
export function showAway(where) {
  $('awaytitle').textContent = where === 'tv' ? 'Playing on the TV' : 'Playing on the laptop';
  $('awaytext').textContent = where === 'tv' ? 'Keep this laptop on and awake: it still runs the game.' : 'The game has moved back to the laptop.';
  $('takeover').textContent = where === 'tv' ? 'Bring it back to this laptop' : 'Show it on this TV'; $('away').hidden = false;
  waitForSaver();
}
// The remote's arrows jump between buttons, for TV browsers that don't use a pointer.
const ARROWS = { ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1] };
export function useRemote(togglePause) {
  addEventListener('keydown', (e) => {
    if (e.key === 'MediaPlayPause' || [10252, 415, 19].includes(e.keyCode)) { e.preventDefault(); togglePause(); return; }
    const dir = ARROWS[e.key] || ARROWS[{ 37:'ArrowLeft', 38:'ArrowUp', 39:'ArrowRight', 40:'ArrowDown' }[e.keyCode]]; if (!dir) return;
    const cover = [$('away'), $('pausedcover')].find((x) => !x.hidden);
    const list = [...(cover || document).querySelectorAll('button')].filter((b) => !b.disabled && b.getClientRects().length && !b.classList.contains('kick'));
    if (!list.length) return; e.preventDefault();
    const now = document.activeElement; if (!list.includes(now)) { list[0].focus(); return; }
    const mid = (b) => { const q = b.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, [x, y] = mid(now); let best = null, least = Infinity;
    for (const b of list) {
      const [bx, by] = mid(b), along = (bx - x) * dir[0] + (by - y) * dir[1], across = Math.abs((bx - x) * dir[1]) + Math.abs((by - y) * dir[0]);
      if (b !== now && along > 4 && along + across * 2 < least) { least = along + across * 2; best = b; }
    }
    if (best) best.focus();
  });
}
