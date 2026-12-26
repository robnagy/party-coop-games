// Everything a phone or the main screen can ask for. An action that returns nothing answers { ok: true }.
import { players, games, mainScreen, phaseInfo, currentGame } from './state.js';
import { broadcast, phoneView, send, sendToHost, sendToPhone } from './broadcast.js';
import { again, pauseGame, resumeGame, start, toLobby } from './flow.js';
import { isPaused } from './clock.js';
import { nameTaken } from './players.js';
import { newControls } from './controls.js';
import { screenActions } from './screens.js';
import { clean, newId } from './util.js';

function removePlayer(p) {
  players.delete(p.id);
  for (const game of games) game.onLeave?.(p);
  for (const res of p.streams) { send(res, { phase: 'join' }); res.end(); }
  broadcast();
}
const removeByKey = (key) => { for (const p of [...players.values()]) if (p.key === key) removePlayer(p); };
function join({ name, helper }) {
  name = clean(name, 16);
  if (!name) return { error: 'Type a name first.' };
  if (nameTaken(name)) return { error: 'Someone already has that name.' };
  if (players.size >= 60) return { error: 'The room is full.' };
  const p = { id: newId(), key: newId(), name, helper: helper === true, admin: false, streams: new Set(), lastSeen: Date.now(), ...newControls() };
  for (const game of games) if (game.newPlayer) p[game.id] = game.newPlayer();
  players.set(p.id, p);
  broadcast();
  return { id: p.id };
}
export function connectPhone(res, id) {
  const p = players.get(id);
  if (!p) return send(res, { phase: 'join' });
  p.streams.add(res);
  res.on('close', () => { p.streams.delete(res); p.lastSeen = Date.now(); broadcast(); });
  broadcast();
}

const phoneActions = {
  join, // the only one without a player yet
  rename(p, { name }) {
    name = clean(name, 16);
    if (!name) return { error: 'Type a name first.' };
    if (nameTaken(name, p.id)) return { error: 'Someone already has that name.' };
    p.name = name;
    for (const game of games) game.onRename?.(p);
    broadcast();
    return { name };
  },
  leave(p) { removePlayer(p); },
  hold(p, body) { if (Array.isArray(body.held) && body.seq > p.seq) currentGame()?.onHold?.(p, body); },
  star(p) {
    if (!p.helper || Date.now() - p.starAt < 90) return;
    p.starAt = Date.now();
    currentGame()?.onStar?.(p);
  },
  again(p) { if (!p.helper) again(); },
  // Some buttons do their work on the main screen itself, so that screen presses them.
  press(p, { button, label }) {
    if (!p.admin) return { error: 'You are not an admin.' };
    if (!mainScreen.buttons.some((b) => b.id === button && b.label === label && !b.disabled)) return { error: 'That button has changed.' };
    sendToHost({ press: { id: button, label } });
  },
  kick(p, { key }) {
    if (!p.admin) return { error: 'You are not an admin.' };
    if (key !== p.key) removeByKey(key);
  },
};
const hostActions = {
  ...screenActions,
  pause() { pauseGame(); },
  resume() { resumeGame(); },
  start({ which }) { start(which); },
  lobby() { if (phaseInfo().over || phaseInfo().stoppable) toLobby(); },
  remove({ key }) { removeByKey(key); },
  admin({ key, on }) {
    for (const p of players.values()) if (p.key === key && !p.helper) p.admin = on === true;
    broadcast();
  },
  buttons({ list }) {
    if (!Array.isArray(list)) return;
    mainScreen.buttons = list;
    for (const p of players.values()) if (p.admin) sendToPhone(p, phoneView(p));
  },
};
const blockedByPause = new Set(['hold', 'star']);
const ANY_SCREEN = Object.keys(screenActions); // these also work on a screen that isn't running the game

export function registerActions() {
  for (const game of games) {
    for (const [all, mine] of [[phoneActions, game.phoneActions], [hostActions, game.hostActions]]) for (const [name, fn] of Object.entries(mine || {})) {
      if (Object.hasOwn(all, name)) throw new Error(`The action "${name}" of ${game.id} already exists.`);
      all[name] = fn;
    }
    for (const name of game.blockedByPause || []) blockedByPause.add(name);
  }
}
export const hasPhoneAction = (name) => Object.hasOwn(phoneActions, name);
export const hasHostAction = (name) => Object.hasOwn(hostActions, name);
const PAUSED = { error: 'The game is paused.' };
export function phoneAction(name, body) {
  if (isPaused() && blockedByPause.has(name)) return PAUSED;
  if (name === 'join') return join(body);
  const p = players.get(body.id);
  if (!p) return name === 'leave' ? { ok: true } : { error: 'You are no longer in the game.' };
  return phoneActions[name](p, body) || { ok: true };
}
export function hostAction(name, body, role, active) {
  if (!active && !ANY_SCREEN.includes(name)) return { ok: true };
  if (isPaused() && blockedByPause.has(name)) return PAUSED;
  return hostActions[name](body, role) || { ok: true };
}
