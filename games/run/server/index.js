import { players, flow, isHere, broadcast, sendToHost, sendToPhone, gameNow, setPhase, takeHold, clearControls, releaseStale } from '../../../platform/server/api.js';
import game, { JOBS } from '../game.js';
import { HEARTS } from '../config.js';

const run = { best: 0, n: 0, seats: [], startsAt: 0, champion: null, streak: 0, result: null };

function start() {
  const wait = flow.phase === 'runover' ? 4 : 7;
  const crew = [...players.values()].filter((p) => isHere(p) && !p.helper).sort((a, b) => a.run.ranAt - b.run.ranAt);
  // The winner stays on, but makes room after three wins if others are waiting.
  let champion = crew.includes(run.champion) ? run.champion : null;
  const solo = crew.length < 2; // nobody to race against, so run for the best time
  if (champion && run.streak >= 3 && crew.length > 2) { crew.push(...crew.splice(crew.indexOf(champion), 1)); champion = null; } // last in line
  if (solo || !champion) { champion = null; run.champion = null; run.streak = 0; }
  const seats = solo ? [null] : [null, null];
  if (champion) seats[champion.run.seat] = champion;
  for (const p of crew) { if (p === run.champion || seats.includes(p)) continue; const free = seats.indexOf(null); if (free >= 0) seats[free] = p; }
  clearControls();
  for (const p of players.values()) p.run.seat = -1;
  seats.forEach((p, i) => { if (p) { p.run.seat = i; p.jobs = Object.keys(JOBS); p.run.ranAt = Date.now(); } });
  run.n += 1;
  run.seats = seats.map((p) => ({ player: p, name: p ? p.name : 'Keyboard', keyboard: !p }));
  run.startsAt = gameNow() + wait * 1000;
  setPhase('run');
}
const sendRun = (p, jump, shoot) => sendToHost({ run: { seat: p.run.seat, jump, shoot, held: { duck: p.held.includes('duck'), shoot: p.held.includes('shoot') } } });
const seatName = (seat) => (seat.player ? seat.player.name : seat.name);
setInterval(() => { if (flow.phase === 'run') for (const p of releaseStale()) sendRun(p); }, 200);

export default {
  ...game,
  start,
  again: start,
  newPlayer: () => ({ seat: -1, ranAt: 0, wins: 0, presses: { jump: 0, shoot: 0 } }),
  onPause(released) { for (const p of released) sendRun(p); },
  onHold(p, body) {
    if (flow.phase !== 'run' || !p.jobs.length) return;
    // Running totals, so even the quickest tap is never lost.
    const now = { jump: Number(body.presses?.jump) || 0, shoot: Number(body.presses?.shoot) || 0 };
    const jump = now.jump !== p.run.presses.jump, shoot = now.shoot !== p.run.presses.shoot;
    p.run.presses = now;
    if (takeHold(p, body) || jump || shoot) sendRun(p, jump, shoot);
  },
  hostPlayer: (p) => ({ wins: p.run.wins, seat: flow.phase === 'run' ? p.run.seat : -1 }),
  hostView: () => ({ n: run.n, hearts: HEARTS, best: run.best, startsIn: Math.max(0, run.startsAt - gameNow()), seats: run.seats.map((x) => ({ name: seatName(x), keyboard: x.keyboard })), result: run.result }),
  phoneView(p) {
    const { winner = null, line = '', seconds = 0 } = flow.phase === 'runover' ? run.result : {};
    return { n: run.n, names: run.seats.map(seatName), seat: p.run.seat, winner, line, seconds };
  },
  blockedByPause: ['runjoin'],
  hostActions: {
    // During a solo countdown, a second person can still join on the laptop's keyboard.
    runjoin() {
      if (flow.phase !== 'run' || run.seats.length > 1 || gameNow() > run.startsAt) return;
      run.seats.push({ player: null, name: run.seats[0].keyboard ? 'Keyboard 2' : 'Keyboard', keyboard: true });
      run.startsAt = Math.max(run.startsAt, gameNow() + 4000);
      broadcast();
    },
    runhit({ seat }) {
      const p = flow.phase === 'run' && run.seats[seat] && run.seats[seat].player;
      if (p) sendToPhone(p, { fx: 'hit' });
    },
    raceover({ n, winner, seconds, hits }) {
      if (flow.phase !== 'run' || n !== run.n || !Array.isArray(hits)) return;
      const solo = run.seats.length === 1, before = run.best;
      seconds = Math.max(0, Math.round(Number(seconds) || 0));
      winner = !solo && [0, 1].includes(winner) ? winner : -1;
      const best = winner >= 0 ? run.seats[winner].player : null;
      if (best && players.has(best.id)) {
        best.run.wins += 1;
        run.streak = run.champion === best ? run.streak + 1 : 1;
        run.champion = best;
      } else { run.champion = null; run.streak = 0; }
      let line = '';
      if (solo) {
        const more = before - seconds + 1;
        line = !before ? "That's the time to beat." : more <= 0 ? 'New best!' : `${more} more second${more === 1 ? '' : 's'} would have beaten your best.`;
        run.best = Math.max(before, seconds);
      }
      run.result = { solo, line, winner, seconds, hits: hits.map((h) => Number(h) || 0).slice(0, 2), streak: run.streak };
      clearControls();
      setPhase('runover');
    },
  },
};
