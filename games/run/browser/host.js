// Two runners, one course, split screen.
import { el } from '../../../platform/browser/dom.js';
import { clock } from '../../../platform/browser/clock.js';
import { TV, post, state } from '../../../platform/browser/session.js';
import { beep } from '../../../platform/browser/sound.js';
import { H, W, cv, fit, g, rnd, words } from '../../../platform/browser/canvas.js';
import { tag } from '../../../platform/browser/host.js';
import { HAZARDS, RX, bounce, boxOf, fall, gapBefore, jump, landsOn, raceSpeed, touches } from './moves.js';
import game from '../game.js';

const RUNCOLOR = ['#ffc23d', '#6cc8ff'], LH = 450, GROUND = 380;
const RUNKEYS = [{ ArrowUp:'jump', ArrowDown:'duck', ArrowRight:'shoot' }, { KeyW:'jump', KeyS:'duck', KeyD:'shoot' }];
let race = null;
function newRace(s) {
  const lane = () => ({ y:0, vy:0, jumps:0, duck:false, fire:false, cool:0, hearts:s.run.hearts, safe:0, i:0, extra:0, nextIn:1, balloonIn:0, heartIn:0, items:[], shots:[], bits:[], hits:0, note:'', noteFor:0 });
  // Every race opens in a new order and favours different obstacles.
  const opening = ['rock', 'beam', 'drone', 'wall', 'cactus', 'pit'].sort(() => Math.random() - .5), mix = { rock:.34, beam:.21, drone:.17, wall:.1, cactus:.09, pit:.09 };
  for (const type of Object.keys(mix)) mix[type] *= rnd(.35, 1.9);
  race = { n:s.run.n, startsAt:clock() + Math.max(1500, s.run.startsIn), t:0, far:rnd(0, 4000), over:false, opening, mix, course:[], newLane:lane, lanes:s.run.seats.map(lane) };
}
function anyHazard() {
  const total = Object.values(race.mix).reduce((a, b) => a + b, 0); let roll = Math.random() * total;
  for (const [type, share] of Object.entries(race.mix)) { roll -= share; if (roll <= 0) return type; }
  return 'rock';
}
// Both runners read the same list, so the course is equally hard for each.
function courseItem(i) {
  while (race.course.length <= i) {
    const n = race.course.length, type = race.opening[n] || anyHazard();
    const bonus = Math.random();
    race.course.push({ type, gap:gapBefore(n, type, race.course[n - 1]?.type), balloon:n > 3 && bonus < .24, heart:n > 3 && bonus > .95 });
  }
  return race.course[i];
}
function laneNote(l, text, time) { l.note = text; l.noteFor = time; }
function laneBurst(l, x, y, color, n) { for (let i = 0; i < n; i++) { const a = rnd(0, 7), v = rnd(50, 260); l.bits.push({ x, y, vx:Math.cos(a) * v, vy:Math.sin(a) * v, life:rnd(.3, .7), color }); } }
function runnerJump(l) {
  const which = jump(l);
  if (which === 1) beep(300, 620, .14, 'sine', .08);
  if (which === 2) { beep(480, 960, .16, 'sine', .08); laneBurst(l, RX, l.y, '#fff', 9); }
}
function stepLane(l, seat, dt) {
  const v = raceSpeed(race.t), rival = race.lanes[1 - seat];
  fall(l, dt);
  l.cool -= dt; l.safe -= dt; l.noteFor -= dt; l.nextIn -= dt;
  if (l.fire && l.cool <= 0) stepShot(l);
  if (l.nextIn <= 0) {
    // A prank drone takes a place of its own, so it can never make the course impossible.
    const item = l.extra > 0 ? { type:'drone', gap:1, prank:true } : courseItem(l.i++);
    if (item.prank) l.extra -= 1;
    l.items.push({ type:item.type, prank:item.prank, x:W + 130, w:HAZARDS[item.type].w, hp:HAZARDS[item.type].hp || 1 });
    // The space before the next one is what counts, so look ahead.
    l.nextIn = l.extra > 0 ? 1 : courseItem(l.i).gap;
    if (item.balloon) l.balloonIn = l.nextIn / 2;
    if (item.heart) l.heartIn = l.nextIn / 2;
  }
  if (l.balloonIn > 0) { l.balloonIn -= dt; if (l.balloonIn <= 0) l.items.push({ type:'balloon', x:W + 130, w:52, hp:2 }); }
  if (l.heartIn > 0) { l.heartIn -= dt; if (l.heartIn <= 0) l.items.push({ type:'heart', x:W + 130, w:60 }); }
  for (const o of l.items) o.x -= v * dt;
  for (const b of l.shots) {
    b.x += 1150 * dt;
    for (const o of l.items) {
      const [x1, x2, y1, y2] = boxOf(o);
      if (b.gone || o.gone || o.type === 'heart' || b.x < x1 || b.x > x2 + 30 || b.y < y1 - 6 || b.y > y2 + 6) continue;
      b.gone = true;
      if (!['drone', 'wall', 'balloon'].includes(o.type)) continue;
      o.hp -= 1; laneBurst(l, o.x, (y1 + Math.min(y2, 200)) / 2, '#fff4dc', 5);
      if (o.hp > 0) { beep(240, 160, .08, 'triangle', .08); continue; }
      o.gone = true; l.hits += 1; laneBurst(l, o.x, (y1 + Math.min(y2, 200)) / 2, o.type === 'balloon' ? '#ff7b88' : '#ffc23d', 16);
      if (o.type === 'balloon' && !rival) {
        const heal = l.hearts < state.run.hearts; if (heal) l.hearts += 1;
        laneNote(l, heal ? 'Heart back!' : 'Pop!', 1.4); beep(700, 1500, .25, 'triangle', .12);
      } else if (o.type === 'balloon') { rival.extra += 1; laneNote(l, 'Prank sent!', 1.4); laneNote(rival, 'Prank drone coming!', 1.8); beep(700, 1500, .25, 'triangle', .12); }
      else beep(220, 70, .18, 'triangle', .12);
    }
  }
  for (const o of l.items) {
    if (o.gone || o.type === 'balloon' || !touches(l, o)) continue;
    if (o.type === 'heart') {
      const heal = l.hearts < state.run.hearts; if (heal) l.hearts += 1;
      o.gone = true; laneNote(l, heal ? 'Extra heart!' : 'Hearts already full!', 1.4); laneBurst(l, o.x, 165, '#d93a2b', 16); beep(700, 1500, .25, 'triangle', .12); continue;
    }
    if (landsOn(l, o)) { o.gone = true; l.hits += 1; bounce(l); laneBurst(l, o.x, 75, '#ffc23d', 16); beep(200, 640, .16, 'triangle', .13); continue; }
    if (l.safe > 0) continue;
    l.hearts -= 1; l.safe = 1.3; if (o.type === 'drone' || o.type === 'wall') o.gone = true;
    laneBurst(l, RX, l.y + 45, '#ff7b88', 18); beep(170, 45, .35, 'sawtooth', .1); post('runhit', { seat });
  }
  l.items = l.items.filter((o) => !o.gone && o.x > -130); l.shots = l.shots.filter((b) => !b.gone && b.x < W + 40);
  for (const b of l.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; } l.bits = l.bits.filter((b) => b.life > 0);
}
function stepRace(dt) {
  race.t += dt; race.far += raceSpeed(race.t) * dt;
  race.lanes.forEach((l, seat) => stepLane(l, seat, dt));
  const [a, b] = race.lanes;
  if (a.hearts > 0 && (!b || b.hearts > 0)) return;
  race.over = true; race.winner = !b ? -1 : a.hearts > 0 ? 0 : b.hearts > 0 ? 1 : a.hits === b.hits ? -1 : a.hits > b.hits ? 0 : 1;
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, f, .25, 'triangle', .13), 300 + i * 130));
  setTimeout(() => { if (race) post('raceover', { n:race.n, winner:race.winner, seconds:Math.floor(race.t), hits:race.lanes.map((l) => l.hits) }); }, 1500);
}
function drawRunner(l, seat) {
  const y = GROUND - l.y, h = l.duck ? 46 : 88, color = RUNCOLOR[seat], step = l.y > 0 ? .9 : Math.sin(race.far / 26), out = l.hearts <= 0;
  if (l.safe > 0 && Math.floor(l.safe * 12) % 2) g.globalAlpha = .35;
  g.save(); g.translate(RX, y); if (out) { g.rotate(-1.4); }
  g.strokeStyle = '#17233c'; g.lineCap = 'round'; g.lineWidth = 11;
  g.beginPath(); g.moveTo(-8, -20); g.lineTo(-8 + step * 15, -5); g.moveTo(9, -20); g.lineTo(9 - step * 15, -5); g.stroke();
  g.fillStyle = color; g.lineWidth = 5; g.beginPath(); g.roundRect(-24, -h, 48, h - 14, 20); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(9, -h + 23, 11, 0, 7); g.fill(); g.lineWidth = 4; g.stroke();
  g.fillStyle = '#17233c'; g.beginPath(); g.arc(12, -h + 23, 5, 0, 7); g.fill();
  g.fillStyle = '#17233c'; g.beginPath(); g.roundRect(8, l.duck ? -32 : -62, 36, 13, 5); g.fill();
  g.restore(); g.globalAlpha = 1;
}
function drawHeart(x, y) { g.beginPath(); g.moveTo(x, y + 26); g.bezierCurveTo(x - 30, y + 6, x - 14, y - 12, x, y + 2); g.bezierCurveTo(x + 14, y - 12, x + 30, y + 6, x, y + 26); }
function drawItem(o) {
  const x = o.x, G = GROUND; g.strokeStyle = '#17233c'; g.lineWidth = 5; g.lineJoin = 'round';
  if (o.type === 'rock') {
    const w = o.w / 2, h = 52;
    g.fillStyle = '#8d7b66'; g.beginPath(); g.moveTo(x - w - 4, G); g.lineTo(x - w * .7, G - h * .8); g.lineTo(x - w * .1, G - h); g.lineTo(x + w * .65, G - h * .85); g.lineTo(x + w + 4, G); g.closePath(); g.fill(); g.stroke();
  } else if (o.type === 'beam') {
    g.fillStyle = '#d93a2b'; g.fillRect(x - 32, -400, 64, G - 64 + 400); g.strokeRect(x - 32, -400, 64, G - 64 + 400);
    g.fillStyle = '#fff4dc'; for (let y = -400; y < G - 100; y += 70) { g.beginPath(); g.moveTo(x - 30, y + 26); g.lineTo(x + 30, y); g.lineTo(x + 30, y + 24); g.lineTo(x - 30, y + 50); g.fill(); }
  } else if (o.type === 'cactus') {
    const arm = (side, from, up) => { g.beginPath(); g.moveTo(x, G - from); g.lineTo(x + side * 34, G - from); g.lineTo(x + side * 34, G - from - up); g.stroke(); };
    g.lineCap = 'round';
    for (const [color, wider] of [['#17233c', 10], ['#3aa655', 0]]) {
      g.strokeStyle = color; g.lineWidth = 16 + wider; arm(-1, 70, 44); arm(1, 104, 46);
      g.lineWidth = 32 + wider; g.beginPath(); g.moveTo(x, G - 4); g.lineTo(x, G - 184); g.stroke();
    }
    g.fillStyle = '#17233c'; for (let y = 30; y < 190; y += 34) g.fillRect(x - 2 + (y % 4 ? 7 : -7), G - y, 4, 10);
  } else if (o.type === 'pit') {
    const w = o.w / 2; g.fillStyle = '#17233c'; g.fillRect(x - w, G, o.w, 600);
    g.fillStyle = '#ffc23d'; g.fillRect(x - w - 14, G, 14, 12); g.fillRect(x + w, G, 14, 12);
  } else if (o.type === 'drone') {
    const y = G - 75 + Math.sin(race.t * 9) * 3; g.fillStyle = o.prank ? '#c9a2ff' : '#e9edf5';
    g.beginPath(); g.ellipse(x, y, 28, 20, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#d93a2b'; g.beginPath(); g.arc(x - 12, y, 6, 0, 7); g.fill();
    g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x, y - 28); g.moveTo(x - 24, y - 28); g.lineTo(x + 24, y - 28); g.stroke();
  } else if (o.type === 'wall') {
    for (let i = 0; i < 5; i++) { g.fillStyle = o.hp > 2 ? '#c98d4b' : '#e3b078'; g.fillRect(x - 29, G - 56 * (i + 1), 58, 56); g.strokeRect(x - 29, G - 56 * (i + 1), 58, 56); }
    if (o.hp <= 2) { g.beginPath(); g.moveTo(x - 20, G - 200); g.lineTo(x + 6, G - 140); g.lineTo(x - 10, G - 100); g.lineTo(x + 18, G - 30); g.stroke(); }
  } else if (o.type === 'heart') {
    g.save(); g.translate(x, G - 165 + Math.sin(race.t * 4) * 5); g.scale(1.9, 1.9); g.fillStyle = '#d93a2b'; g.lineWidth = 3; drawHeart(0, -10); g.fill(); g.stroke(); g.restore();
  } else {
    const y = G - 183 + Math.sin(race.t * 3) * 5; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + 28); g.lineTo(x, y + 62); g.stroke();
    g.fillStyle = '#ff7b88'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, 25, 30, 0, 0, 7); g.fill(); g.stroke(); words('!', x, y + 13, 36, '#fff', 'center');
  }
}
function drawRace() {
  const k = cv.height / H, names = state.run.seats.map((s) => s.name), wait = Math.ceil((race.startsAt - clock()) / 1000);
  const solo = race.lanes.length < 2, up = solo ? 390 : 0, bottom = solo ? H - up : LH;
  race.lanes.forEach((l, seat) => {
    g.setTransform(k, 0, 0, k, 0, (seat * LH + up) * k); g.save(); g.beginPath(); g.rect(0, -up, W, bottom + up); g.clip();
    g.fillStyle = seat ? '#cfe9ea' : '#ffe3b8'; g.fillRect(0, -up, W, bottom + up);
    for (const [far, size, color] of [[.15, 190, seat ? '#a9d3d5' : '#f8c98f'], [.35, 110, seat ? '#7fb9bc' : '#eba86c']]) {
      g.fillStyle = color; const span = size * 3.2, off = (race.far * far) % span;
      for (let x = -off - span; x < W + span; x += span) { g.beginPath(); g.moveTo(x, GROUND); g.quadraticCurveTo(x + span / 2, GROUND - size * 2, x + span, GROUND); g.fill(); }
    }
    g.fillStyle = seat ? '#0f7173' : '#8a4b2a'; g.fillRect(0, GROUND, W, bottom - GROUND);
    g.fillStyle = 'rgba(255,255,255,.22)'; for (let x = -(race.far % 120); x < W; x += 120) g.fillRect(x, GROUND + 20, 60, 6);
    l.items.forEach(drawItem); drawRunner(l, seat);
    g.fillStyle = '#d93a2b'; for (const b of l.shots) { g.beginPath(); g.roundRect(b.x - 14, GROUND - b.y - 4, 24, 9, 4); g.fill(); }
    for (const b of l.bits) { g.globalAlpha = Math.min(1, b.life * 2.5); g.fillStyle = b.color; g.fillRect(b.x - 4, GROUND - b.y - 4, 8, 8); } g.globalAlpha = 1;
    g.translate(0, -up);
    words(names[seat], 28, 48, 34, '#17233c');
    for (let i = 0; i < state.run.hearts; i++) {
      const x = 42 + i * 40, y = 72; g.fillStyle = i < l.hearts ? '#d93a2b' : 'rgba(23,35,60,.2)';
      drawHeart(x, y); g.fill();
    }
    words(solo ? Math.floor(race.t) + (Math.floor(race.t) === 1 ? ' second' : ' seconds') : l.hits + (l.hits === 1 ? ' hit' : ' hits'), W - 28, 48, 34, '#17233c', 'right');
    if (solo && state.run.best) words(race.t > state.run.best ? 'New best!' : 'Best: ' + state.run.best, W - 28, 84, 26, '#17233c', 'right');
    if (race.over) words(solo ? 'Game over' : race.winner === seat ? 'Winner!' : race.winner < 0 ? 'Draw!' : 'Out!', W / 2, 180, 90, '#17233c', 'center');
    else if (wait > 0) {
      const s = state.run.seats[seat];
      words(s.keyboard ? (seat ? 'Keys: W jump, S duck, D shoot' : 'Keys: ↑ jump, ↓ duck, → shoot') : 'Jump, duck and shoot on your phone', W / 2, 150, 40, '#17233c', 'center');
      words('Shoot crates and drones. You can also jump on a drone.', W / 2, 188, 28, '#17233c', 'center');
      words('Jump again in the air to clear a cactus or a wide pit.', W / 2, 222, 28, '#17233c', 'center');
      words(solo ? 'Catch a heart or shoot a balloon to win back a heart.' : 'Shoot a balloon to prank your rival. Catch a heart to heal.', W / 2, 256, 28, '#17233c', 'center');
      if (solo && !TV) words('Second player? Press W to join on the keyboard.', W / 2, 290, 28, '#17233c', 'center');
      words(wait, W / 2, solo ? 385 : 345, 90, '#d93a2b', 'center');
    } else if (l.noteFor > 0) words(l.note, W / 2, 120, 46, '#17233c', 'center');
    g.restore();
  });
  if (!solo) { g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#17233c'; g.fillRect(0, LH - 4, W, 8); }
}
function raceInput(m) {
  if (!race || race.over) return; const l = race.lanes[m.seat]; if (!l) return;
  if (m.held) { l.duck = !!m.held.duck; l.fire = !!m.held.shoot; }
  if (clock() < race.startsAt) return;
  if (m.jump) runnerJump(l);
  if (m.shoot && !l.fire && l.cool <= 0) { l.fire = true; stepShot(l); l.fire = false; }
}
function stepShot(l) { l.cool = .15; l.shots.push({ x:RX + 34, y:l.y + (l.duck ? 26 : 56) }); beep(880, 300, .09, 'square', .035); }
function raceKey(e, down) {
  if (!state || state.paused || state.phase !== 'run' || !race) return;
  for (const seat of [0, 1]) {
    const job = RUNKEYS[seat][e.code]; if (!job) continue;
    e.preventDefault();
    if (!state.run.seats[seat]) { if (down && job === 'jump' && !e.repeat && clock() < race.startsAt) post('runjoin', {}); return; }
    if (!state.run.seats[seat].keyboard || race.over) return;
    const l = race.lanes[seat];
    if (job === 'jump') { if (down && !e.repeat && clock() >= race.startsAt) runnerJump(l); }
    else if (job === 'duck') l.duck = down; else l.fire = down;
  }
}
addEventListener('keydown', (e) => raceKey(e, true)); addEventListener('keyup', (e) => raceKey(e, false));
addEventListener('blur', () => { if (race) race.lanes.forEach((l, i) => { if (state?.run && state.run.seats[i] && state.run.seats[i].keyboard) l.duck = l.fire = false; }); });
// ----- What the platform asks for -----
function update(s) {
  if (s.phase !== 'run') { race = null; return; }
  fit(); if (!race || race.n !== s.run.n) newRace(s);
  else if (race.lanes.length < s.run.seats.length) { race.lanes.push(race.newLane()); race.startsAt = clock() + s.run.startsIn; beep(500, 900, .2, 'triangle', .12); }
}
export default {
  ...game,
  title(s) {
    if (s.phase === 'run') return '';
    const r = s.run.result;
    return r.solo ? 'You lasted ' + r.seconds + (r.seconds === 1 ? ' second' : ' seconds') : r.winner < 0 ? "It's a draw!" : s.run.seats[r.winner].name + ' wins!';
  },
  status(s) {
    if (s.phase === 'run') return '';
    const r = s.run.result;
    return r.solo ? r.line : 'Lasted ' + r.seconds + ' seconds' + (r.streak > 1 ? ' · ' + r.streak + ' wins in a row' : '');
  },
  cards: (s) => s.phase === 'runover' ? s.run.seats.map((x, i) => {
    const card = el('div', x.name, 'card'); if (i === s.run.result.winner) card.classList.add('top');
    card.append(el('small', s.run.result.hits[i] + ' targets hit')); return card;
  }) : [],
  nextButton: (s) => s.phase === 'runover' && { label:s.run.seats.length < 2 ? 'Run again' : 'Next race', click:() => post('start', { which:'run' }) },
  endButton: (s) => s.phase === 'run' && { label:'Stop race', click:() => post('lobby', {}) },
  personTags: (s, p) => p.seat >= 0 ? [tag('Running', RUNCOLOR[p.seat], true)] : p.wins ? [el('span', p.wins + (p.wins === 1 ? ' win' : ' wins'))] : [],
  update,
  message(data) { if (data.run) raceInput(data.run); },
  frame(dt, moving) {
    if (state.phase !== 'run' || !race) return;
    if (moving && !race.over && clock() >= race.startsAt) stepRace(dt);
    drawRace();
  },
  pausedNow() { if (race) race.lanes.forEach((l) => { l.duck = l.fire = false; }); },
  goAway() { race = null; },
};
