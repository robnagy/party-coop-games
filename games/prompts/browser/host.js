import { el } from '../../../platform/browser/dom.js';
import { crewHere, post } from '../../../platform/browser/session.js';
import { beep } from '../../../platform/browser/sound.js';
import { MIN_PLAYERS } from '../config.js';
import game from '../game.js';

const rank = (s) => [...s.players].sort((a, b) => b.score - a.score);
function winnersLine(s) {
  const ranked = rank(s), winners = ranked.filter((p) => !p.helper && p.score === ranked[0].score).map((p) => p.name);
  return winners.length > 3 ? "It's a tie!" : winners.join(' and ') + (winners.length > 1 ? ' win!' : ' wins!');
}
let lastPhase = '';
function update({ phase }) {
  if (phase === lastPhase) return;
  if (lastPhase && phase === 'results') [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, f, .28, 'triangle', .14), i * 130));
  if (lastPhase && phase === 'final') [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, f, .4, 'triangle', .14), i * 170));
  lastPhase = phase;
}
export default {
  ...game,
  title: (s) => s.phase === 'final' ? winnersLine(s) : s.prompts.prompt,
  status: (s, left) => s.phase === 'final' ? 'Final scores' : ['Round ' + s.prompts.round + ' of ' + s.prompts.rounds, left].filter(Boolean).join(' · '),
  cards(s) {
    const { answers } = s.prompts;
    if (s.phase === 'results' && !answers.length) return [el('p', 'Nobody answered this one.')];
    return answers.map((a) => {
      const card = el('div', a.text, 'card');
      if (s.phase === 'results') {
        if (a.votes && a.votes === answers[0].votes) card.classList.add('top');
        card.append(el('small', a.name + ' · ' + a.votes + (a.votes === 1 ? ' vote' : ' votes')));
      }
      return card;
    });
  },
  nextButton(s) {
    if (s.phase === 'final') return { label:'Play again', disabled:crewHere(s) < MIN_PLAYERS, click:() => post('start', { which:'prompts' }) };
    const last = s.prompts.round >= s.prompts.rounds;
    return { label:{ write:'Go to voting', vote:'Show results', results:last ? 'Final scores' : 'Next round' }[s.phase], click:() => post('next', { phase:s.phase }) };
  },
  secondButton: (s) => s.phase === 'write' && { label:'Skip this prompt', click:() => post('skip', { turn:s.prompts.turn }) },
  rank,
  personTags: (s, p) => [p.done && el('span', 'done', 'done'), !p.helper && el('span', p.score)].filter(Boolean),
  update,
  // The last 10 seconds of writing and voting.
  beat(left) { if (left <= 10) beep(left <= 3 ? 1100 : 800, 500, .05, 'triangle', .14); },
  goAway() { lastPhase = ''; },
};
