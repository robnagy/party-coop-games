// How runners move and what they can touch. Nothing here draws or makes a sound, so the tests can use it too.
// Heights are measured from the ground up.
export const RX = 220;
export const HAZARDS = { rock:{ w:46 }, beam:{ w:64 }, drone:{ w:50, hp:2 }, wall:{ w:58, hp:4 }, cactus:{ w:44 }, pit:{ w:210 } };
export const raceSpeed = (t) => Math.min(860, 400 + t * 6);

// The first jump reaches 185 high. A second one in the air reaches up to 296, which still fits in half a screen.
// Says which jump it was, or 0 when both are used up.
export function jump(l) {
  if (l.y <= 0) { l.vy = 980; l.y = .1; l.jumps = 1; return 1; }
  if (l.jumps >= 2) return 0;
  l.vy = 760; l.jumps = 2; return 2;
}
export function fall(l, dt) {
  if (l.y <= 0 && l.vy <= 0) return;
  l.vy -= (l.duck ? 6200 : 2600) * dt; l.y += l.vy * dt;
  if (l.y <= 0) { l.y = 0; l.vy = 0; }
}
// Left, right, bottom and top.
export function boxOf(o) {
  const w = o.w / 2;
  if (o.type === 'rock') return [o.x - w, o.x + w, 0, 48];
  if (o.type === 'beam') return [o.x - w, o.x + w, 64, 999];
  if (o.type === 'drone') return [o.x - w, o.x + w, 50, 100];
  if (o.type === 'wall') return [o.x - w, o.x + w, 0, 280];
  if (o.type === 'cactus') return [o.x - w, o.x + w, 0, 200];
  if (o.type === 'pit') return [o.x - w, o.x + w, -99, 8];
  if (o.type === 'heart') return [o.x - w, o.x + w, 130, 200];
  return [o.x - 26, o.x + 26, 150, 215];
}
export function touches(l, o) {
  const [x1, x2, y1, y2] = boxOf(o), top = l.y + (l.duck ? 46 : 88);
  return RX + 17 >= x1 + 5 && RX - 17 <= x2 - 5 && top >= y1 + 4 && l.y <= y2 - 5;
}
// Coming down on a drone squashes it. The runner bounces off and can still jump once more.
export const landsOn = (l, o) => o.type === 'drone' && l.vy < 0 && l.y > 60 && touches(l, o);
export function bounce(l) { l.vy = 620; l.jumps = 1; }
// The seconds before obstacle number n. A wall takes time to shoot, and a cactus takes a long jump.
export function gapBefore(n, type, previous, random = Math.random) {
  const gap = n < 5 ? 1.5 + random() * .4 : Math.max(.8, 1.3 - n * .008) + random() * (random() < .2 ? .9 : .4);
  return gap + (type === 'wall' ? .45 : type === 'cactus' ? .3 : 0) + (previous === 'cactus' ? .3 : 0);
}
