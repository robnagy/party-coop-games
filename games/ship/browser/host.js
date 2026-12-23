import { $, el } from '../../../platform/browser/dom.js';
import { clock } from '../../../platform/browser/clock.js';
import { crewHere, endsAt, post, state } from '../../../platform/browser/session.js';
import { beep } from '../../../platform/browser/sound.js';
import { H, W, cv, dist, fit, g, rnd, words } from '../../../platform/browser/canvas.js';
import { tag } from '../../../platform/browser/host.js';
import { engine } from './engine.js';
import game, { JOBS } from '../game.js';

let sim = null, held = {};

// ----- Solo practice: the laptop's keyboard does every job -----
const KEYS = { left:'← key', right:'→ key', thrust:'↑ key', brake:'↓ key', laser:'Space', shield:'S', magnet:'A' };
const KEYMAP = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'thrust', ArrowDown:'brake', Space:'laser', KeyS:'shield', KeyA:'magnet' };
function onKey(e, down) {
  const job = KEYMAP[e.code];
  if (!job || !state || state.paused || state.phase !== 'ship' || !state.ship.practice) return;
  e.preventDefault();
  if (state.ship.rescue) { if (down && !e.repeat) post('mash', {}); return; }
  held[job] = down; showHeld();
}
addEventListener('keydown', (e) => onKey(e, true)); addEventListener('keyup', (e) => onKey(e, false));
addEventListener('blur', () => { if (state?.ship?.practice) { held = {}; showHeld(); } });
function showHeld() { for (const c of document.querySelectorAll('.job[data-job]')) c.classList.toggle('on', !!held[c.dataset.job]); }
function jobTag(job) { const c = tag(...JOBS[job]); c.dataset.job = job; return c; }

// ----- The flight itself -----
function newSim(s) {
  sim = { flight:s.ship.flight, startsAt:clock() + Math.max(2000, s.ship.startsIn), over:false, cells:0, sector:1, fuel:100, hull:s.ship.config.hull, charge:1,
    ship:{ x:W / 2, y:H / 2, vx:0, vy:0, a:-Math.PI / 2, safe:0, cool:0 }, rocks:[], fuelCells:[], shots:[], bits:[], spawnIn:1, helped:[], helpAt:0, gold:null, goldIn:rnd(8, 12), beaten:false, saved:false, note:'', noteTill:0 };
  sim.stars = Array.from({ length:130 }, () => [Math.random(), Math.random(), rnd(1, 3)]);
  for (let i = 0; i < 4; i++) addRock(); addCell(); addCell();
}
function rock(x, y, size, speed) {
  const a = rnd(0, 7);
  return { x, y, size, r:[0, 22, 38, 60][size], vx:Math.cos(a) * speed, vy:Math.sin(a) * speed, a:0, spin:rnd(-.8, .8), shape:Array.from({ length:10 }, () => rnd(.78, 1.1)) };
}
function addRock() {
  let x, y, tries = 0;
  do { if (Math.random() < .5) { x = Math.random() < .5 ? -55 : W + 55; y = rnd(0, H); } else { x = rnd(0, W); y = Math.random() < .5 ? -55 : H + 55; } }
  while (dist({ x, y }, sim.ship) < 330 && ++tries < 30);
  sim.rocks.push(rock(x, y, Math.random() < .6 ? 3 : 2, rnd(35, 75) + sim.sector * 8));
}
function addCell() {
  let c, tries = 0;
  do c = { x:rnd(110, W - 110), y:rnd(190, H - 90) }; while ((dist(c, sim.ship) < 280 || sim.fuelCells.some((o) => dist(o, c) < 300)) && ++tries < 40);
  sim.fuelCells.push(c);
}
function addGold() {
  // Gold drifts along next to a rock, so fetching it is always a gamble.
  const near = sim.rocks.filter((r) => r.x > 150 && r.x < W - 150 && r.y > 220 && r.y < H - 130 && dist(r, sim.ship) > 260);
  if (!near.length) return false;
  const r = near[Math.floor(Math.random() * near.length)], a = rnd(0, 7);
  sim.gold = { x:r.x + Math.cos(a) * (r.r + 48), y:r.y + Math.sin(a) * (r.r + 48), vx:r.vx, vy:r.vy, life:9 };
  beep(1200, 1600, .25, 'sine', .08); return true;
}
function collect(n, x, y, color) {
  const s = sim, best = state.ship.best;
  s.cells += n; s.fuel = Math.min(100, s.fuel + 35); burst(x, y, color, 16);
  const sector = 1 + Math.floor(s.cells / 5);
  if (sector > s.sector) {
    s.sector = sector; const repaired = s.hull < state.ship.config.hull; if (repaired) s.hull += 1;
    note('Sector ' + s.sector + (repaired ? ': hull repaired' : ''), 2200);
  } else if (n > 1) note('Gold! +' + n, 1300);
  if (best > 0 && s.cells > best && !s.beaten) { s.beaten = true; note('New best!', 2500); [659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, f, .25, 'triangle', .14), i * 120)); }
}
// Stars from the little helper. Most are just for fun. Now and then one pops a rock or tops up the fuel.
let lastNote = 0;
function helperStar() {
  const s = sim; if (!s || s.over) return;
  const now = clock(), p = s.ship, a = rnd(0, 7);
  if (now - lastNote > 90) { lastNote = now; const f = [523, 587, 659, 784, 880, 1047][Math.floor(Math.random() * 6)]; beep(f, f * 1.5, .16, 'sine', .07); }
  if (s.helped.length > 40) s.helped.shift();
  const star = { x:p.x, y:p.y, vx:Math.cos(a) * 330, vy:Math.sin(a) * 330, a, life:1.3, color:['#ffc23d','#ff7b88','#7ee081','#6cc8ff','#c9a2ff'][Math.floor(Math.random() * 5)], target:null };
  if (!s.waiting && now > s.startsAt && now > s.helpAt) {
    const near = s.rocks.filter((r) => dist(r, p) < 480).sort((x, y) => dist(x, p) - dist(y, p))[0];
    if (near) { star.target = near; star.life = 3; s.helpAt = now + 6000; }
    else if (s.fuel < 60) { s.fuel += 5; note('A star for the fuel tank!', 1200); s.helpAt = now + 9000; }
  }
  s.helped.push(star);
}
function moveStars(dt) {
  for (const b of sim.helped) {
    if (b.target && !sim.waiting) {
      if (!sim.rocks.includes(b.target)) b.target = null;
      else {
        const d = dist(b, b.target) || 1; b.vx = (b.target.x - b.x) / d * 520; b.vy = (b.target.y - b.y) / d * 520;
        if (d < b.target.r + 12) { sim.rocks.splice(sim.rocks.indexOf(b.target), 1); burst(b.target.x, b.target.y, '#ffc23d', 18); beep(700, 1400, .2, 'triangle', .1); b.life = 0; }
      }
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += 5 * dt; b.life -= dt;
  }
  sim.helped = sim.helped.filter((b) => b.life > 0);
}
function drawStars() {
  for (const b of sim.helped) {
    g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.globalAlpha = Math.min(1, b.life * 1.6); g.fillStyle = b.color; g.beginPath();
    for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5, r = i % 2 ? 8 : 18; g.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
    g.fill(); g.restore();
  }
}
function burst(x, y, color, n) { for (let i = 0; i < n; i++) { const a = rnd(0, 7), v = rnd(40, 260); sim.bits.push({ x, y, vx:Math.cos(a) * v, vy:Math.sin(a) * v, life:rnd(.3, .8), color }); } }
function note(text, ms) { sim.note = text; sim.noteTill = clock() + ms; }
function wrap(o, r) { if (o.x < -r) o.x = W + r; else if (o.x > W + r) o.x = -r; if (o.y < -r) o.y = H + r; else if (o.y > H + r) o.y = -r; }
function breakRock(r) {
  sim.rocks.splice(sim.rocks.indexOf(r), 1); burst(r.x, r.y, '#b9a58a', 10);
  if (r.size > 1) for (let i = 0; i < 2; i++) { const n = rock(r.x, r.y, r.size - 1, rnd(70, 120)); n.vx += r.vx * .5; n.vy += r.vy * .5; sim.rocks.push(n); }
}
function endFlight(reason) {
  if (!sim || sim.over) return;
  sim.over = true; beep(300, 40, .9, 'sawtooth', .09);
  post('over', { flight:sim.flight, cells:sim.cells, sector:sim.sector, reason });
}
const crewSize = () => Math.max(1, state.players.filter((p) => p.jobs.length).length);
function step(dt) {
  const s = sim, p = s.ship, cfg = state.ship.config;
  if (held.left) p.a -= 2.7 * dt;
  if (held.right) p.a += 2.7 * dt;
  if (held.thrust) {
    p.vx += Math.cos(p.a) * 300 * dt; p.vy += Math.sin(p.a) * 300 * dt;
    s.bits.push({ x:p.x - Math.cos(p.a) * 26, y:p.y - Math.sin(p.a) * 26, vx:-Math.cos(p.a) * 200 + rnd(-50, 50), vy:-Math.sin(p.a) * 200 + rnd(-50, 50), life:.35, color:'#ffc23d' });
  }
  const drag = Math.exp(-(held.brake ? 3.2 : .55) * dt), speed = Math.hypot(p.vx, p.vy), cap = Math.min(1, 340 / (speed || 1));
  p.vx *= drag * cap; p.vy *= drag * cap; p.x += p.vx * dt; p.y += p.vy * dt; wrap(p, 24);
  p.safe -= dt; p.cool -= dt;
  s.shieldOn = !!held.shield && s.charge > (s.shieldOn ? 0 : .15);
  s.charge = Math.max(0, Math.min(1, s.charge + (s.shieldOn ? -dt / 3 : dt / 5)));
  if (held.laser && p.cool <= 0) {
    p.cool = .32; beep(900, 250, .12);
    s.shots.push({ x:p.x + Math.cos(p.a) * 30, y:p.y + Math.sin(p.a) * 30, vx:Math.cos(p.a) * 760, vy:Math.sin(p.a) * 760, life:.95 });
  }
  for (const b of s.shots) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
  for (const b of s.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
  s.bits = s.bits.filter((b) => b.life > 0);
  for (const r of s.rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.spin * dt; wrap(r, r.r); }
  for (const b of s.shots) { const r = s.rocks.find((r) => dist(r, b) < r.r + 6); if (r) { b.life = 0; breakRock(r); beep(200, 60, .2, 'triangle', .12); } }
  s.shots = s.shots.filter((b) => b.life > 0);
  for (const r of [...s.rocks]) {
    const reach = s.shieldOn ? 48 : 20, d = dist(r, p);
    if (d > r.r * .92 + reach) continue;
    const nx = (r.x - p.x) / (d || 1), ny = (r.y - p.y) / (d || 1);
    if (s.shieldOn) {
      const v = Math.max(120, Math.hypot(r.vx, r.vy)); r.vx = nx * v; r.vy = ny * v; p.vx -= nx * 40; p.vy -= ny * 40;
      r.x = p.x + nx * (r.r + reach + 2); r.y = p.y + ny * (r.r + reach + 2); beep(500, 700, .1, 'sine', .08);
    } else if (p.safe <= 0) {
      post('hit', { flight:s.flight }); s.hull -= 1; p.safe = 2.2; p.vx = -nx * 160; p.vy = -ny * 160; breakRock(r); burst(p.x, p.y, '#ff7b88', 22); beep(160, 40, .4, 'sawtooth', .1);
      if (s.hull <= 0) {
        if (s.saved) return endFlight('hull');
        s.saved = true; s.waiting = true; [0, 250, 500].forEach((t) => setTimeout(() => beep(900, 500, .22, 'square', .06), t));
        return post('rescue', { flight:s.flight });
      }
      note(s.hull === 1 ? 'One more hit and we are done!' : 'Hit!', 1300);
    }
  }
  for (const c of [...s.fuelCells]) {
    const d = dist(c, p);
    if (held.magnet && d < 380) { c.x += (p.x - c.x) / d * 280 * dt; c.y += (p.y - c.y) / d * 280 * dt; }
    if (d > 50) continue;
    s.fuelCells.splice(s.fuelCells.indexOf(c), 1); beep(440, 1100, .18, 'triangle', .12); collect(1, c.x, c.y, '#7ee081'); addCell();
  }
  if (s.gold) {
    const c = s.gold, d = dist(c, p);
    c.x += c.vx * dt; c.y += c.vy * dt; c.life -= dt;
    if (held.magnet && d < 380) { c.x += (p.x - c.x) / d * 280 * dt; c.y += (p.y - c.y) / d * 280 * dt; }
    if (d < 50) { s.gold = null; beep(660, 1760, .3, 'triangle', .15); collect(3, c.x, c.y, '#ffc23d'); }
    else if (c.life <= 0 || c.x < -30 || c.x > W + 30 || c.y < -30 || c.y > H + 30) s.gold = null;
    if (!s.gold) s.goldIn = rnd(10, 16);
  } else { s.goldIn -= dt; if (s.goldIn <= 0 && !addGold()) s.goldIn = 1; }
  s.spawnIn -= dt;
  if (s.spawnIn <= 0) { s.spawnIn = Math.max(1.2, 3.4 - s.sector * .3); if (s.rocks.length < Math.min(7, 2 + crewSize()) + s.sector * 2) addRock(); }
  s.fuel -= dt * 100 / cfg.fuelSeconds * (1 + (s.sector - 1) * .07); // each sector burns a little faster
  s.alarm = (s.alarm || 0) - dt;
  if (s.fuel < 30 && s.alarm <= 0) { s.alarm = 1.4; beep(740, 740, .14, 'square', .05); setTimeout(() => beep(560, 560, .18, 'square', .05), 170); }
  if (s.fuel <= 0) endFlight('fuel');
}
function draw() {
  const s = sim, p = s.ship, now = clock(), k = cv.height / H;
  g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#0b1322'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#7f8dab'; for (const [x, y, r] of s.stars) g.fillRect(x * W, y * H, r, r);
  for (const c of s.gold ? [...s.fuelCells, s.gold] : s.fuelCells) {
    const gold = c === s.gold, color = gold ? '#ffc23d' : '#7ee081';
    if (gold && c.life < 3 && Math.floor(c.life * 4) % 2) g.globalAlpha = .45;
    g.fillStyle = color; g.beginPath(); g.roundRect(c.x - 15, c.y - 20, 30, 40, 7); g.fill(); g.fillRect(c.x - 7, c.y - 27, 14, 8);
    g.fillStyle = '#0b1322'; g.beginPath(); g.moveTo(c.x + 4, c.y - 13); g.lineTo(c.x - 8, c.y + 3); g.lineTo(c.x - 1, c.y + 3); g.lineTo(c.x - 4, c.y + 14); g.lineTo(c.x + 8, c.y - 3); g.lineTo(c.x + 1, c.y - 3); g.fill();
    g.strokeStyle = gold ? color : 'rgba(126,224,129,.45)'; g.lineWidth = gold ? 6 : 3; g.beginPath(); g.arc(c.x, c.y, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (gold ? Math.max(0, c.life / 9) : 1)); g.stroke();
    if (gold) words('+3', c.x, c.y + 72, 28, color, 'center');
    g.globalAlpha = 1;
  }
  for (const r of s.rocks) {
    g.save(); g.translate(r.x, r.y); g.rotate(r.a); g.beginPath();
    r.shape.forEach((m, i) => { const a = i / 10 * Math.PI * 2; g.lineTo(Math.cos(a) * r.r * m, Math.sin(a) * r.r * m); });
    g.closePath(); g.fillStyle = '#8d7b66'; g.fill(); g.strokeStyle = '#cdbb9f'; g.lineWidth = 4; g.stroke(); g.restore();
  }
  g.strokeStyle = '#7ee081'; g.lineWidth = 5; g.lineCap = 'round';
  for (const b of s.shots) { g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * .03, b.y - b.vy * .03); g.stroke(); }
  for (const b of s.bits) { g.globalAlpha = Math.min(1, b.life * 2.5); g.fillStyle = b.color; g.fillRect(b.x - 3, b.y - 3, 6, 6); } g.globalAlpha = 1;
  if (held.magnet) { g.strokeStyle = 'rgba(201,162,255,.5)'; g.lineWidth = 3; g.setLineDash([10, 14]); g.beginPath(); g.arc(p.x, p.y, 380, 0, 7); g.stroke(); g.setLineDash([]); }
  g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = p.safe > 0 ? .5 : 1;
  g.fillStyle = '#d93a2b'; g.beginPath(); g.moveTo(-4, -10); g.lineTo(-26, -26); g.lineTo(-20, 0); g.lineTo(-26, 26); g.lineTo(-4, 10); g.fill();
  g.fillStyle = '#fff4dc'; g.beginPath(); g.moveTo(34, 0); g.quadraticCurveTo(10, -18, -20, -11); g.lineTo(-20, 11); g.quadraticCurveTo(10, 18, 34, 0); g.fill();
  g.fillStyle = '#6cc8ff'; g.beginPath(); g.arc(9, 0, 6, 0, 7); g.fill(); g.restore();
  drawStars();
  if (s.shieldOn) { g.fillStyle = 'rgba(108,200,255,.2)'; g.strokeStyle = '#6cc8ff'; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, 48, 0, 7); g.fill(); g.stroke(); }
  const bar = (label, y, v, color) => { words(label, 32, y + 20, 24, '#fff'); g.fillStyle = '#2a3956'; g.fillRect(130, y, 300, 24); g.fillStyle = color; g.fillRect(130, y, 300 * Math.max(0, v), 24); };
  bar('Fuel', 30, s.fuel / 100, s.fuel < 30 ? '#ff7b88' : '#7ee081'); bar('Shield', 68, s.charge, '#6cc8ff');
  words('Hull', 32, 126, 24, '#fff'); for (let i = 0; i < state.ship.config.hull; i++) { g.fillStyle = i < s.hull ? '#fff4dc' : '#2a3956'; g.fillRect(130 + i * 44, 106, 36, 24); }
  words(s.cells + (s.cells === 1 ? ' cell' : ' cells'), W - 32, 66, 48, '#fff', 'right'); words('Sector ' + s.sector, W - 32, 102, 26, '#b8c4dc', 'right');
  const more = state.ship.best - s.cells + 1;
  if (state.ship.best > 0) words(more > 0 ? more + ' more to beat your best' : 'New best!', W - 32, 138, 26, '#ffc23d', 'right');
  if (s.waiting) {
    const q = state.ship.rescue || { taps:0, need:1 }, left = state.ship.rescue ? Math.max(0, Math.ceil((s.rescueEnds - now) / 1000)) : '';
    g.fillStyle = 'rgba(11,19,34,.82)'; g.fillRect(0, 0, W, H);
    words('Save the ship!', W / 2, H * .34, 100, '#ff7b88', 'center');
    words(state.ship.practice ? 'Hammer the space bar' : 'Everyone, tap your phone as fast as you can', W / 2, H * .34 + 62, 38, '#fff', 'center');
    g.fillStyle = '#2a3956'; g.fillRect(W / 2 - 330, H * .52, 660, 56); g.fillStyle = '#7ee081'; g.fillRect(W / 2 - 330, H * .52, 660 * Math.min(1, q.taps / q.need), 56);
    drawStars(); words(left, W / 2, H * .78, 120, '#ffc23d', 'center'); return;
  }
  const wait = Math.ceil((s.startsAt - now) / 1000), swap = Math.ceil((endsAt - now) / 1000);
  if (wait > 0) {
    words('Collect fuel. Dodge the rocks. Gold counts as 3.', W / 2, H * .26, 46, '#fff', 'center'); words(state.ship.practice ? 'Your keys are listed on the right' : 'Check your phone for your job', W / 2, H * .26 + 52, 34, '#b8c4dc', 'center');
    words(wait, W / 2, H * .78, 130, '#ffc23d', 'center');
  } else if (endsAt && swap <= 5) words(swap > 0 ? 'Jobs swap in ' + swap : 'Swap!', W / 2, 66, 46, '#ffc23d', 'center');
  else if (s.fuel < 30) words('Fuel is low!', W / 2, 66, 46, '#ff7b88', 'center');
  if (now < s.noteTill) words(s.note, W / 2, H * .3, 56, '#fff', 'center');
}

// ----- What the platform asks for -----
function update(s) {
  if (s.phase !== 'ship') { sim = null; held = {}; engine(false); return; }
  const now = s.ship;
  if (!now.practice || !sim || now.rescue) held = now.held;
  fit();
  if (!sim || sim.flight !== now.flight) newSim(s);
  else if (sim.deal !== undefined && sim.deal !== now.deal) { note('New jobs! Check your phone', 1800); beep(660, 880, .3, 'sine', .12); }
  sim.deal = now.deal;
  if (now.rescue) { sim.waiting = true; sim.saved = true; sim.rescueEnds = clock() + now.rescue.msLeft; }
  else if (sim.waiting && now.outcome === 'saved') {
    sim.waiting = false; sim.hull = 2; sim.ship.safe = 3; sim.fuel = Math.max(sim.fuel, 40);
    sim.rocks = sim.rocks.filter((r) => dist(r, sim.ship) > 260);
    note('Saved! That only works once', 2500); [523, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, f, .25, 'triangle', .14), i * 110));
  } else if (sim.waiting && now.outcome === 'failed') endFlight('hull');
  showHeld();
}
export default {
  ...game,
  title: (s) => s.phase === 'shipover' ? s.ship.result.cells + (s.ship.result.cells === 1 ? ' fuel cell' : ' fuel cells') + ' collected' : '',
  status(s) {
    if (s.phase === 'ship') return '';
    const r = s.ship.result;
    return ({ fuel:'Out of fuel', hull:'The ship fell apart' }[r.reason] || 'Flight over') + ' in sector ' + r.sector + ' · ' + (r.record ? 'New best!' : !r.previous ? "That's the score to beat" : (r.previous - r.cells + 1) + ' more would have beaten your best');
  },
  cards: (s) => s.phase === 'shipover' ? s.ship.result.awards.map((a) => { const card = el('div', a.name + ': ' + a.title, 'card'); card.append(el('small', a.detail)); return card; }) : [],
  nextButton: (s) => s.phase === 'shipover' && { label:'Fly again', disabled:crewHere(s) < 1 && !s.ship.practice, click:() => post('start', { which:s.ship.practice ? 'practice' : 'ship' }) },
  endButton: (s) => s.phase === 'ship' && { label:'End flight', click:() => endFlight('ended') },
  // During a practice flight the list of people makes room for the keys.
  people: (s) => s.phase === 'ship' && s.ship.practice && Object.entries(KEYS).map(([job, key]) => { const li = el('li', ''); li.append(el('span', key, 'name'), jobTag(job)); return li; }),
  personTags: (s, p) => p.jobs.map(jobTag),
  update,
  message(data) {
    if (data.heldOnly) { if (!state.ship.practice) held = data.heldOnly; showHeld(); }
    else if (data.star) helperStar();
    else if (data.taps !== undefined && state.ship.rescue) { state.ship.rescue.taps = data.taps; beep(300 + 500 * data.taps / state.ship.rescue.need, 500, .05, 'triangle', .08); }
  },
  frame(dt, moving) {
    if (state.phase !== 'ship' || !sim) return;
    const flying = moving && !sim.over && !sim.waiting && clock() >= sim.startsAt;
    engine(!!(flying && held.thrust));
    if (flying) step(dt);
    if (moving && !sim.over) moveStars(dt);
    draw();
  },
  // The last 3 seconds before a job swap.
  beat(left) { if (left <= 3) beep(620, 620, .12, 'sine', .12); },
  pausedNow(s) { engine(false); if (s.ship?.practice) held = {}; },
  goAway() { sim = null; held = {}; engine(false); },
};
