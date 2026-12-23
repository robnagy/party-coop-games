import { players, flow, isHere, hereCount, broadcast, sendToHost, gameNow, isPaused, later, setPhase, shuffle, clean } from '../../../platform/server/api.js';
import game, { COLORS, SIZES, SIDE, START, MOVE, UNDO, CLEAR } from '../game.js';
import { MIN_PLAYERS, CHOOSE_SECONDS, DRAW_SECONDS, SHOW_SECONDS, MIN_DRAWINGS, MOST_POINTS } from '../config.js';
import { blanks, judge } from './guesses.js';
import WORDS from './words.js';

const MOST_STEPS = 20000;
// n is different for every drawing, also across games. turn counts from 1 in each game.
const show = { n: 0, turn: 0, laps: 1, lap: 0, drawer: null, words: [], word: '', open: [], guesses: [], steps: [] };
let deck = [];

const artists = () => [...players.values()].filter((p) => isHere(p) && !p.helper);
const guessers = () => artists().filter((p) => p !== show.drawer);
// Whoever has drawn least goes next, in an order that was shuffled at the start.
const waiting = () => artists().filter((p) => p.sketch.drawn < show.laps).sort((a, b) => a.sketch.drawn - b.sketch.drawn || a.sketch.place - b.sketch.place);

function start() {
  if (hereCount() < MIN_PLAYERS) return;
  for (const p of players.values()) Object.assign(p.sketch, { score: 0, drawn: 0 });
  shuffle(artists()).forEach((p, i) => { p.sketch.place = i; });
  show.turn = 0;
  show.laps = Math.ceil(MIN_DRAWINGS / artists().length);
  nextDrawing();
}
function nextDrawing() {
  const [drawer] = waiting();
  if (!drawer || artists().length < 2) return finish();
  // Every word comes up once before any of them repeats, even across games.
  if (deck.length < 3) deck = shuffle(WORDS);
  show.lap = drawer.sketch.drawn;
  drawer.sketch.drawn += 1;
  Object.assign(show, { n: show.n + 1, turn: show.turn + 1, drawer, words: deck.splice(-3), word: '', open: [], guesses: [], steps: [] });
  for (const p of players.values()) p.sketch.gained = 0;
  setPhase('choose', CHOOSE_SECONDS, () => choose(show.words[0]));
}
function choose(word) {
  show.word = word;
  const { n } = show, letters = [...word.replaceAll(' ', '')].length, order = shuffle([...Array(letters).keys()]);
  const hint = (after, count) => later(() => {
    if (flow.phase !== 'sketch' || show.n !== n) return;
    show.open = order.slice(0, count);
    broadcast();
  }, after * DRAW_SECONDS * 1000);
  if (letters >= 4) hint(.5, 1);
  if (letters >= 6) hint(.75, 2);
  setPhase('sketch', DRAW_SECONDS, endDrawing);
}
function endDrawing() { setPhase('sketched', SHOW_SECONDS, nextDrawing); }
function finish() { setPhase('sketchover'); }
// Goes on when there is nothing left to wait for.
function moveOn() {
  if (!['choose', 'sketch'].includes(flow.phase)) return;
  const drawerHere = players.has(show.drawer.id) && isHere(show.drawer);
  if (flow.phase === 'choose') { if (!drawerHere) nextDrawing(); }
  else if (!drawerHere || guessers().every((p) => p.sketch.gained)) endDrawing();
}
setInterval(() => { if (!isPaused()) moveOn(); }, 1000);

const whole = (x, most) => Number.isInteger(x) && x >= 0 && x <= most;
function goodStep(step) {
  if (!Array.isArray(step)) return false;
  const [kind, x, y, color, size] = step;
  if (kind === UNDO || kind === CLEAR) return step.length === 1;
  if (!whole(x, SIDE) || !whole(y, SIDE)) return false;
  return kind === MOVE ? step.length === 3 : kind === START && step.length === 5 && whole(color, COLORS.length - 1) && whole(size, SIZES.length - 1);
}

export default {
  ...game,
  start,
  // Someone who joins late gets as many turns as the others still have.
  newPlayer: () => ({ score: 0, gained: 0, drawn: show.lap, place: 1000 }),
  onLeave: moveOn,
  onRename(p) { for (const g of show.guesses) if (g.key === p.key) g.name = p.name; },
  hostPlayer: (p) => ({ score: p.sketch.score, drawing: p === show.drawer && ['choose', 'sketch'].includes(flow.phase), done: p.sketch.gained > 0 && p !== show.drawer && flow.phase === 'sketch' }),
  // The word stays off the main screen until the drawing is over.
  hostView: () => ({
    n: show.n, turn: show.turn, turns: show.turn + waiting().reduce((sum, p) => sum + show.laps - p.sketch.drawn, 0), drawer: show.drawer.name,
    hint: flow.phase === 'sketch' ? blanks(show.word, show.open) : '', word: flow.phase === 'sketched' ? show.word : '',
    guesses: show.guesses.slice(-8).map(({ name, text, how }) => ({ name, text, how })), steps: show.steps.length,
  }),
  phoneView(p) {
    const mine = p === show.drawer, { score, gained } = p.sketch;
    return {
      n: show.n, mine, drawer: show.drawer.name, score, gained,
      words: mine && flow.phase === 'choose' ? show.words : [],
      word: flow.phase === 'sketched' || (mine && flow.phase === 'sketch') ? show.word : '',
      place: [...players.values()].filter((x) => x.sketch.score > score).length + 1,
    };
  },
  blockedByPause: ['word', 'steps', 'guess', 'sketchnext'],
  phoneActions: {
    word(p, { n, word }) { if (flow.phase === 'choose' && p === show.drawer && n === show.n && show.words.includes(word)) choose(word); },
    // The phone says where its steps belong in the list, so a repeated or late message changes nothing.
    // The answer is how many steps there are now. It is -1 when the drawing is over.
    steps(p, { n, from, steps }) {
      if (flow.phase !== 'sketch' || p !== show.drawer || n !== show.n) return { have: -1 };
      if (from === show.steps.length && Array.isArray(steps) && steps.every(goodStep) && from + steps.length <= MOST_STEPS) {
        show.steps.push(...steps);
        sendToHost({ ink: { n, from, steps } });
      }
      return { have: show.steps.length };
    },
    drawing(p, { n }) { return { steps: p === show.drawer && n === show.n ? show.steps : [] }; },
    guess(p, { n, text }) {
      text = clean(text, 40);
      if (flow.phase !== 'sketch' || n !== show.n || p === show.drawer || p.helper || p.sketch.gained) return { error: 'Too late for that one.' };
      if (!text) return { error: 'Type a guess first.' };
      const how = judge(text, show.word);
      // A near miss would give the word away, so its text stays on the phone.
      show.guesses.push({ key: p.key, name: p.name, how, text: how === 'wrong' ? text : '' });
      if (how === 'right') {
        const left = Math.max(0, flow.deadline - gameNow()) / (DRAW_SECONDS * 1000), others = guessers().length;
        p.sketch.gained = Math.round(MOST_POINTS * (1 + left) / 2);
        p.sketch.score += p.sketch.gained;
        // The person drawing gets the full points when everybody has guessed it.
        const share = Math.round(MOST_POINTS / Math.max(1, others));
        show.drawer.sketch.gained += share;
        show.drawer.sketch.score += share;
      }
      broadcast();
      moveOn();
      return { how };
    },
  },
  hostActions: {
    // The number and phase are sent along so a second click can't skip the next drawing as well.
    sketchnext({ n, phase }) {
      if (n !== show.n || phase !== flow.phase) return;
      if (phase === 'sketch') endDrawing();
      else if (phase === 'choose' || phase === 'sketched') nextDrawing();
    },
    sketchstop() { if (['choose', 'sketch', 'sketched'].includes(flow.phase)) finish(); },
    drawing({ n, have }) { return { from: have, steps: n === show.n ? show.steps.slice(have) : [] }; },
  },
};
