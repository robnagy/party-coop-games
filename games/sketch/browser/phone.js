import { el } from '../../../platform/browser/dom.js';
import { post } from '../../../platform/browser/link.js';
import { buzz } from '../../../platform/browser/effects.js';
import { alertPlayer, form, main, message } from '../../../platform/browser/phone.js';
import { inkOn } from './ink.js';
import game, { COLORS, COLOR_NAMES, SIZES, SIDE, START, MOVE, UNDO, CLEAR } from '../game.js';

const BATCH = 250; // steps in one message, which keeps it under the server's size limit
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function chooseWord({ n, words }) {
  alertPlayer();
  const buttons = words.map((word) => el('button', word, { className:'choice', onclick:() => { buttons.forEach((b) => { b.disabled = true; }); post('word', { n, word }); } }));
  main.append(el('h1', 'Your turn to draw'), el('p', 'Pick a word. Keep it secret!'), ...buttons);
}
// Sends new steps in order, one message at a time, until this canvas is gone.
async function sendSteps(n, canvas, ink) {
  let have = 0;
  // After a reload, the drawing so far comes back from the server.
  const saved = (await post('drawing', { n })).steps || [];
  if (saved.length) { const mine = [...ink.steps]; ink.reset(); ink.add([...saved, ...mine]); have = saved.length; }
  while (canvas.isConnected) {
    if (have === ink.steps.length) { await pause(40); continue; }
    const out = await post('steps', { n, from:have, steps:ink.steps.slice(have, have + BATCH) });
    if (out.have === -1) return;
    if (out.have === undefined) await pause(400); else have = out.have;
  }
}
function drawingBoard({ n, word }) {
  const canvas = el('canvas'), pens = el('div', null, { className:'pens' }), tools = el('div', null, { className:'pens tools' });
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Draw here');
  main.append(el('h1', 'Draw: ' + word), canvas, pens, tools);
  const ink = inkOn(canvas);
  let color = 0, size = 1, finger = null, last = null;
  const at = (e) => {
    const r = canvas.getBoundingClientRect(), edge = canvas.clientLeft, side = canvas.clientWidth, on = (v) => Math.max(0, Math.min(SIDE, Math.round(v / side * SIDE)));
    return [on(e.clientX - r.left - edge), on(e.clientY - r.top - edge)];
  };
  canvas.onpointerdown = (e) => {
    e.preventDefault(); if (finger !== null) return;
    finger = e.pointerId; try { canvas.setPointerCapture(finger); } catch {}
    last = at(e); ink.add([[START, ...last, color, size]]);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== finger) return;
    const events = e.getCoalescedEvents?.() || [];
    for (const point of (events.length ? events : [e]).map(at)) {
      if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 5) continue;
      last = point; ink.add([[MOVE, ...point]]);
    }
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = (e) => { if (e.pointerId === finger) finger = null; };
  const press = (list, chosen) => list.forEach((b, i) => b.setAttribute('aria-pressed', i === chosen));
  const colorButtons = COLORS.map((c, i) => {
    const b = el('button', i === COLORS.length - 1 ? COLOR_NAMES[i] : '', { type:'button', onclick:() => { color = i; press(colorButtons, i); } });
    b.style.background = c; b.setAttribute('aria-label', COLOR_NAMES[i]); return b;
  });
  const sizeButtons = SIZES.map((s, i) => {
    const b = el('button', null, { type:'button', onclick:() => { size = i; press(sizeButtons, i); } }), dot = el('i');
    dot.style.width = dot.style.height = 6 + i * 9 + 'px'; b.append(dot); b.setAttribute('aria-label', ['Thin', 'Medium', 'Thick'][i] + ' pen'); return b;
  });
  const step = (label, kind) => el('button', label, { type:'button', onclick:() => { if (finger === null) ink.add([[kind]]); } });
  press(colorButtons, color); press(sizeButtons, size);
  pens.append(...colorButtons); tools.append(...sizeButtons, step('Undo', UNDO), step('Clear', CLEAR));
  sendSteps(n, canvas, ink);
}
function guessForm({ n, drawer }) {
  const field = el('input', null, { maxLength:40, autocomplete:'off', placeholder:'Your guess', enterKeyHint:'send' });
  field.setAttribute('aria-label', 'Your guess'); field.setAttribute('autocapitalize', 'off'); field.setAttribute('autocorrect', 'off');
  main.append(form('What is ' + drawer + ' drawing?', field, 'Guess', async (text) => {
    const { how, error } = await post('guess', { n, text });
    if (how === 'right') { buzz([40, 40, 90]); return {}; }
    if (how === 'near') { buzz(60); return { error:'Very close! Check the spelling.' }; }
    if (how === 'wrong') field.value = '';
    field.focus();
    return { error:error || '“' + text.trim() + '” is not it.' };
  }));
}
const points = (n) => n + (n === 1 ? ' point' : ' points');
export default {
  ...game,
  header: (s) => ({ points:s.sketch.score + ' pts' }),
  bodyClass: ({ phase, sketch:d }) => phase === 'sketch' && d.mine ? 'artist' : '',
  // The person drawing earns points during the drawing. That must not clear their canvas.
  key: ({ phase, sketch:d }) => [d.n, d.mine, phase === 'sketch' && !d.mine && d.gained > 0, phase === 'sketchover' ? d.place : 0],
  draw({ phase, sketch:d }) {
    if (phase === 'sketchover') message(d.place === 1 ? 'You won!' : 'You finished #' + d.place, points(d.score));
    else if (phase === 'sketched') message('It was: ' + d.word, d.gained ? 'You got ' + points(d.gained) + '.' : d.mine ? 'Nobody guessed it.' : 'No points this time.');
    else if (phase === 'choose') { if (d.mine) chooseWord(d); else message(d.drawer + ' is choosing a word', 'Get ready to guess.'); }
    else if (d.mine) drawingBoard(d);
    else if (d.gained) message('You got it!', '+' + points(d.gained) + '. Don\'t tell the others.');
    else guessForm(d);
  },
};
