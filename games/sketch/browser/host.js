import { $, el } from '../../../platform/browser/dom.js';
import { crewHere, post, state } from '../../../platform/browser/session.js';
import { rank, winnersLine } from '../../../platform/browser/scores.js';
import { beep } from '../../../platform/browser/sound.js';
import { MIN_PLAYERS } from '../config.js';
import { inkOn } from './ink.js';
import game from '../game.js';

const ink = inkOn($('picture'));
let shown = 0, asking = false, before = null;

// Steps normally arrive one message after another. After a reload or a lost message this fetches the rest.
async function catchUp() {
  if (asking) return;
  asking = true;
  const n = shown;
  try {
    const { from, steps } = await (await post('drawing', { n, have:ink.steps.length })).json();
    if (n === shown && from === ink.steps.length) ink.add(steps);
  } catch {}
  asking = false;
}
function guessLine({ name, text, how }) {
  const li = el('li', '', how);
  li.append(el('b', name), how === 'right' ? 'guessed it!' : how === 'near' ? 'is very close' : text);
  return li;
}
function sounds(s) {
  const { n, guesses } = s.sketch, done = s.players.filter((p) => p.done).length, now = { n, phase:s.phase, done, count:guesses.length };
  if (before && before.n === n && s.phase === 'sketch' && done > before.done) [660, 990].forEach((f, i) => setTimeout(() => beep(f, f, .16, 'triangle', .13), i * 90));
  if (before && before.phase !== s.phase) {
    if (s.phase === 'sketched') [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, f, .28, 'triangle', .14), i * 130));
    if (s.phase === 'sketchover') [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, f, .4, 'triangle', .14), i * 170));
  }
  before = now;
}
function update(s) {
  const d = s.sketch, on = s.phase === 'sketch' || s.phase === 'sketched';
  $('easel').hidden = !on;
  if (!d) { before = null; return; }
  if (d.n !== shown) { shown = d.n; ink.reset(); }
  if (on && d.steps > ink.steps.length) catchUp();
  $('picture').setAttribute('aria-label', 'Drawing by ' + d.drawer);
  $('guesses').replaceChildren(...d.guesses.map(guessLine));
  sounds(s);
}
const spaced = (hint) => hint.replaceAll(' ', '  ');
export default {
  ...game,
  bodyClass: (s) => 'sketching' + (s.phase === 'sketchover' ? '' : ' easel') + (s.phase === 'sketch' ? ' hinting' : ''),
  title: (s) => ({ choose:s.sketch.drawer + ' is choosing a word', sketch:spaced(s.sketch.hint), sketched:'It was: ' + s.sketch.word })[s.phase] || winnersLine(s),
  status(s, left) {
    if (s.phase === 'sketchover') return 'Final scores';
    const { drawer, turn, turns } = s.sketch;
    return ['Drawing ' + turn + ' of ' + turns, s.phase === 'sketch' ? drawer + ' is drawing' : '', s.phase === 'sketched' ? 'by ' + drawer : left].filter(Boolean).join(' · ');
  },
  nextButton(s) {
    const { n } = s.sketch, { phase } = s;
    if (phase === 'sketchover') return { label:'Play again', disabled:crewHere(s) < MIN_PLAYERS, click:() => post('start', { which:'sketch' }) };
    return { label:{ choose:'Skip this player', sketch:'Show the word', sketched:'Next drawing' }[phase], click:() => post('sketchnext', { n, phase }) };
  },
  stopButton: () => ({ label:'End game', click:() => post('sketchstop', {}) }),
  rank,
  personTags: (s, p) => [p.drawing && el('span', 'drawing', 'done'), p.done && el('span', 'got it', 'done'), !p.helper && el('span', p.score)].filter(Boolean),
  update,
  message({ ink: more }) {
    if (!more || more.n !== shown) return;
    if (more.from === ink.steps.length) ink.add(more.steps); else catchUp();
  },
  beat(left) { if (left <= 10 && state.phase === 'sketch') beep(left <= 3 ? 1100 : 800, 500, .05, 'triangle', .14); },
  goAway() { shown = 0; before = null; ink.reset(); $('easel').hidden = true; },
};
