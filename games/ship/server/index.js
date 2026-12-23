import { players, flow, hereCount, broadcast, sendToHost, sendToPhone, gameNow, later, cancel, setPhase, countdown, stopTimer,
  setHeld, takeHold, newUsage, releaseStale, shuffle } from '../../../platform/server/api.js';
import game, { JOBS } from '../game.js';
import { SWAP_SECONDS, HULL, FUEL_SECONDS, RESCUE_SECONDS, RESCUE_TAPS } from '../config.js';
import { giveAwards } from './awards.js';

const ship = { flight: 0, deal: 0, startsAt: 0, best: 0, practiceBest: 0, result: null, practice: false, rescue: null, outcome: '' };
const newStats = () => ({ naps: 0, taps: 0, stars: 0 });
const crewNow = () => [...players.values()].filter((p) => p.streams.size > 0 && !p.helper);

function start(which) {
  if (which === 'ship' && hereCount() < 1) return;
  const wait = flow.phase === 'shipover' ? 3 : 7; // a rematch starts faster
  ship.flight += 1;
  ship.practice = which === 'practice';
  ship.startsAt = gameNow() + wait * 1000;
  endRescue();
  ship.outcome = '';
  for (const p of players.values()) { p.usage = newUsage(); p.ship.stats = newStats(); }
  if (ship.practice) return setPhase('ship');
  dealJobs();
  setPhase('ship', wait + SWAP_SECONDS, swapJobs);
}

// ---------- Rescue ----------
function endRescue() { if (ship.rescue) cancel(ship.rescue.timer); ship.rescue = null; }
function startRescue() {
  const crew = crewNow();
  for (const p of players.values()) { setHeld(p, []); p.ship.taps = 0; }
  // The job timer waits while the crew is busy saving the ship.
  const swapIn = flow.deadline ? Math.max(5000, flow.deadline - gameNow()) : 0;
  stopTimer();
  ship.rescue = { until: gameNow() + RESCUE_SECONDS * 1000, need: RESCUE_TAPS * (ship.practice ? 1 : Math.max(1, crew.length)), taps: 0, laptop: 0, swapIn,
    timer: later(() => finishRescue('failed'), RESCUE_SECONDS * 1000) };
  broadcast();
}
function countTaps() {
  const rescue = ship.rescue;
  rescue.taps = rescue.laptop + [...players.values()].reduce((sum, p) => sum + p.ship.taps, 0);
  if (rescue.taps >= rescue.need) return finishRescue('saved');
  sendToHost({ taps: rescue.taps });
}
function finishRescue(outcome) {
  const { swapIn } = ship.rescue;
  endRescue();
  ship.outcome = outcome;
  for (const p of players.values()) { p.ship.stats.taps = p.ship.taps; p.ship.taps = 0; }
  if (outcome === 'saved' && swapIn) countdown(swapIn, swapJobs);
  broadcast();
}

// ---------- Who does what ----------
function swapJobs() {
  dealJobs();
  setPhase('ship', SWAP_SECONDS, swapJobs);
}
function dealJobs() {
  const crew = crewNow(), all = Object.keys(JOBS);
  ship.deal += 1;
  if (!crew.length) return;
  // Five jobs are always needed. Magnet and brake join in with 6 and 7 players.
  const jobs = all.slice(0, Math.max(5, Math.min(all.length, crew.length)));
  let best = null;
  for (let i = 0; i < 80; i++) {
    const people = shuffle(crew), order = shuffle(jobs), deal = new Map(people.map((p) => [p, []]));
    for (let n = 0; n < Math.max(jobs.length, people.length); n++) deal.get(people[n % people.length]).push(order[n % order.length]);
    let cost = 0;
    for (const [p, list] of deal) {
      cost += list.filter((j) => p.jobs.includes(j)).length; // nobody should keep a job
      if (list.includes('left') && list.includes('right')) cost += 10; // steering takes two people
    }
    if (!best || cost < best.cost) best = { cost, deal };
  }
  for (const p of players.values()) { setHeld(p, []); p.jobs = best.deal.get(p) || []; if (p.jobs.length) p.ship.flew = true; }
}
// Someone who is gone passes their jobs to the others.
function handOver(p) {
  if (flow.phase !== 'ship') return false;
  const others = crewNow().filter((o) => o !== p);
  if (!others.length || !p.jobs.length) return false;
  for (const job of p.jobs) {
    if ([...players.values()].some((o) => o !== p && o.jobs.includes(job))) continue;
    others.sort((a, b) => a.jobs.length - b.jobs.length)[0].jobs.push(job);
    others[0].ship.flew = true;
  }
  setHeld(p, []);
  p.jobs = [];
  return true;
}
function heldNow() {
  const out = {};
  for (const p of players.values()) for (const job of p.held) out[job] = true;
  return out;
}
const sendHeld = () => sendToHost({ heldOnly: heldNow() });
setInterval(() => {
  if (flow.phase !== 'ship' || ship.practice) return;
  const released = releaseStale();
  let moved = false;
  for (const p of players.values()) if (p.jobs.length && !p.streams.size && Date.now() - p.lastSeen > 3000) moved = handOver(p) || moved;
  if (moved) broadcast(); else if (released.length) sendHeld();
}, 200);

export default {
  ...game,
  start,
  stop: endRescue,
  again() { if (!ship.practice) start('ship'); },
  newPlayer: () => ({ flew: false, taps: 0, stats: newStats() }),
  onLeave: handOver,
  onRename(p) { for (const a of ship.result ? ship.result.awards : []) if (a.key === p.key) a.name = p.name; },
  onPause: sendHeld,
  onHold(p, body) { if (flow.phase === 'ship' && !ship.rescue && takeHold(p, body)) sendHeld(); },
  onStar(p) {
    if (flow.phase !== 'ship') return;
    p.ship.stats.stars += 1;
    if (ship.rescue) { p.ship.taps += 1; countTaps(); }
    sendToHost({ star: true });
  },
  hostPlayer: (p) => ({ jobs: flow.phase === 'ship' ? p.jobs : [] }),
  hostView: () => ({
    held: heldNow(), flight: ship.flight, deal: ship.deal, startsIn: Math.max(0, ship.startsAt - gameNow()), config: { hull: HULL, fuelSeconds: FUEL_SECONDS },
    result: ship.result, best: ship.practice ? ship.practiceBest : ship.best, practice: ship.practice, outcome: ship.outcome,
    rescue: ship.rescue && { msLeft: Math.max(0, ship.rescue.until - gameNow()), taps: ship.rescue.taps, need: ship.rescue.need },
  }),
  phoneView: (p) => ({
    deal: ship.deal, practice: ship.practice, rescue: !!ship.rescue,
    result: flow.phase === 'shipover' ? { cells: ship.result.cells, previous: ship.result.previous, record: ship.result.record, award: ship.result.awards.find((a) => a.key === p.key) } : null,
  }),
  blockedByPause: ['tap', 'mash'],
  phoneActions: {
    tap(p, { count }) {
      if (!ship.rescue || ship.practice) return;
      // The phone sends its running total, so a lost message costs nothing.
      p.ship.taps = Math.max(p.ship.taps, Math.min(100, Math.floor(Number(count)) || 0));
      countTaps();
    },
  },
  hostActions: {
    hit({ flight }) {
      if (flow.phase !== 'ship' || flight !== ship.flight || ship.practice) return;
      for (const p of players.values()) {
        if (p.jobs.includes('shield')) p.ship.stats.naps += 1;
        if (!p.helper) sendToPhone(p, { fx: 'hit' });
      }
    },
    rescue({ flight }) { if (flow.phase === 'ship' && flight === ship.flight && !ship.rescue && !ship.outcome) startRescue(); },
    mash() { if (ship.rescue && ship.practice) { ship.rescue.laptop += 1; countTaps(); } },
    over({ flight, cells, sector, reason }) {
      if (flow.phase !== 'ship' || flight !== ship.flight) return;
      cells = Number(cells) || 0;
      endRescue();
      for (const p of players.values()) setHeld(p, []);
      const bestKey = ship.practice ? 'practiceBest' : 'best', previous = ship[bestKey];
      ship.result = { cells, sector: Number(sector) || 1, reason, previous, record: previous > 0 && cells > previous, awards: ship.practice ? [] : giveAwards() };
      ship[bestKey] = Math.max(previous, cells);
      for (const p of players.values()) { p.jobs = []; p.ship.flew = false; }
      setPhase('shipover');
    },
  },
};
