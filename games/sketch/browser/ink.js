// Turns a list of drawing steps into a picture. The phone and the main screen both use it, so they always show the same.
import { COLORS, SIZES, SIDE, START, MOVE, UNDO } from '../game.js';

export function inkOn(canvas) {
  const g = canvas.getContext('2d'), steps = [];
  let lines = []; // what the steps add up to; a line without points stands for a cleared page
  const wipe = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); };
  // Draws a line from its point number i on.
  function trace({ color, size, points }, i) {
    const scale = canvas.width / SIDE;
    g.strokeStyle = COLORS[color]; g.lineWidth = SIZES[size] * scale; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(points[i][0] * scale, points[i][1] * scale);
    for (const [x, y] of points.slice(i)) g.lineTo(x * scale, y * scale);
    g.stroke();
    if (points.length > 1) return;
    // A line without any length isn't drawn at all, so a single tap gets a filled circle.
    g.fillStyle = COLORS[color]; g.beginPath(); g.arc(points[0][0] * scale, points[0][1] * scale, g.lineWidth / 2, 0, 7); g.fill();
  }
  function redraw() {
    wipe();
    for (const line of lines.slice(lines.map((l) => !l.points).lastIndexOf(true) + 1)) trace(line, 0);
  }
  function add(more) {
    let all = false;
    for (const step of more) {
      const [kind, x, y, color, size] = step, last = lines.at(-1);
      steps.push(step);
      if (kind === START) { lines.push({ color, size, points: [[x, y]] }); if (!all) trace(lines.at(-1), 0); }
      else if (kind === MOVE) { if (last?.points) { last.points.push([x, y]); if (!all) trace(last, last.points.length - 2); } }
      else { if (kind === UNDO) lines.pop(); else if (last?.points) lines.push({}); all = true; }
    }
    if (all) redraw();
  }
  new ResizeObserver(() => {
    const side = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (side && canvas.width !== side) { canvas.width = canvas.height = side; redraw(); }
  }).observe(canvas);
  wipe();
  return { steps, add, reset() { steps.length = 0; lines = []; wipe(); } };
}
