import { players } from '../../../platform/server/api.js';

const secs = (n) => `${Math.round(n)} second${Math.round(n) === 1 ? '' : 's'}`;
// Title, what it counts, how to say it, and the least that earns it.
const AWARDS = [
  ['Trigger-happy', (t) => t.seconds.laser, (v) => `Fired the laser for ${secs(v)}`, 2],
  ['Dizziest pilot', (t) => (t.seconds.left || 0) + (t.seconds.right || 0), (v) => `Spent ${secs(v)} turning`, 2],
  ['Lead foot', (t) => t.seconds.thrust, (v) => `Burned the engine for ${secs(v)}`, 2],
  ['Brake enthusiast', (t) => t.seconds.brake, (v) => `Braked for ${secs(v)}`, 2],
  ['Bodyguard', (t) => t.seconds.shield, (v) => `Held the shield for ${secs(v)}`, 2],
  ['Most magnetic', (t) => t.seconds.magnet, (v) => `Ran the magnet for ${secs(v)}`, 2],
  ['Shield? What shield?', (t) => t.naps, (v) => `Had the shield for ${v} hits`, 2],
  ['Life saver', (t) => t.taps, (v) => `${v} rescue taps`, 10],
  ['Button masher', (t) => t.presses, (v) => `${v} button presses`, 12],
];
const statsOf = (p) => ({ ...p.usage, ...p.ship.stats });
export function giveAwards() {
  const crew = [...players.values()].filter((p) => p.ship.flew && !p.helper), options = [];
  for (const [title, read, say, least] of AWARDS) {
    const total = crew.reduce((sum, p) => sum + (read(statsOf(p)) || 0), 0);
    for (const p of crew) {
      const v = read(statsOf(p)) || 0;
      // Whoever did the largest share of something is first in line for that award.
      if (v >= least) options.push({ p, title, detail: say(v), share: v / total + Math.random() * .05 });
    }
  }
  options.sort((a, b) => b.share - a.share);
  const out = new Map();
  for (const o of options) if (!out.has(o.p) && ![...out.values()].some((x) => x.title === o.title)) out.set(o.p, o);
  const helpers = [...players.values()].filter((p) => p.helper && (p.streams.size > 0 || p.ship.stats.stars)).map((p) => (
    { key: p.key, name: p.name, title: 'Star of the ship', detail: p.ship.stats.stars ? `Sent out ${p.ship.stats.stars} star${p.ship.stats.stars === 1 ? '' : 's'}` : 'Kept the crew company' }));
  return crew.map((p) => {
    const o = out.get(p) || { title: 'Calm under pressure', detail: `${p.usage.presses} button press${p.usage.presses === 1 ? '' : 'es'}` };
    return { key: p.key, name: p.name, title: o.title, detail: o.detail };
  }).concat(helpers);
}
