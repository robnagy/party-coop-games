// A TV's browser opens /tv and shows a code. Someone at the laptop has to allow it.
// Only one screen runs the game at a time, because the action games are worked out on that screen.
import crypto from 'node:crypto';
import { hostStreams, mainScreen, phaseInfo } from './state.js';
import { broadcast, hostView, send } from './broadcast.js';
import { pauseGame, toLobby } from './flow.js';
import { newId } from './util.js';

const screens = new Set(); // every open main screen: { res, role }
const tv = { fresh: false, key: '', ask: null, active: 'laptop' };

const isLaptop = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
export function screenOf(req) {
  if (isLaptop(req)) return 'laptop';
  const key = /(?:^|; )tv=([0-9a-f]{24})/.exec(req.headers.cookie || '')?.[1];
  return tv.key && key === tv.key ? 'tv' : null;
}
export const isActive = (role) => role === tv.active;
function askNow() { if (tv.ask && Date.now() > tv.ask.until) tv.ask = null; return tv.ask; }
function tellLaptop() {
  const ask = askNow();
  for (const x of screens) if (x.role === 'laptop') send(x.res, { ask: ask && ask.answer === 'wait' ? { code: ask.code } : null });
}
function useScreen(role) {
  if (role !== tv.active) {
    // A live game exists only on the old screen, so it can't move along.
    if (phaseInfo().live) toLobby();
    tv.active = role;
  }
  hostStreams.clear(); mainScreen.buttons = [];
  for (const x of screens) if (x.role === role) hostStreams.add(x.res); else send(x.res, { away: role });
  broadcast();
}
function screenGone() {
  // If the screen drops out in a live game, wait for it.
  setTimeout(() => { if (!hostStreams.size && phaseInfo().live) pauseGame(); }, 2500);
}
export function openScreen(res, role) {
  const screen = { res, role };
  screens.add(screen);
  res.on('close', () => { screens.delete(screen); if (hostStreams.delete(res)) screenGone(); });
  if (role === 'laptop') tellLaptop();
  // A TV that has just been allowed takes over straight away.
  if (role === 'tv' && tv.fresh) { tv.fresh = false; return useScreen('tv'); }
  if (role !== tv.active) return send(res, { away: tv.active });
  hostStreams.add(res);
  send(res, hostView());
}
// The TV asks for its answer. The cookie is only there when the answer is yes.
export function checkAsk(id) {
  const ask = askNow(), mine = ask && ask.id === id;
  if (!mine) return { answer: 'gone' };
  if (ask.answer !== 'yes') return { answer: ask.answer };
  tv.ask = null;
  return { answer: 'yes', cookie: `tv=${tv.key}; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400` };
}
export const tvActions = {
  ask() {
    if (askNow() && tv.ask.answer === 'wait') return { busy: true };
    tv.ask = { id: newId(), code: String(crypto.randomInt(1000, 10000)), answer: 'wait', until: Date.now() + 180000 };
    tellLaptop();
    return { id: tv.ask.id, code: tv.ask.code };
  },
};
export const screenActions = {
  takeover(body, role) { useScreen(role); },
  tvanswer({ code, yes }, role) {
    const ask = askNow();
    if (role === 'laptop' && ask && ask.answer === 'wait' && ask.code === code) { ask.answer = yes === true ? 'yes' : 'no'; if (yes === true) { tv.key = newId(); tv.fresh = true; } }
    tellLaptop();
  },
};
