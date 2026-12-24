import { $, el } from '../../../platform/browser/dom.js';
import { crewHere, post } from '../../../platform/browser/session.js';
import { rank, winnersLine } from '../../../platform/browser/scores.js';
import { beep } from '../../../platform/browser/sound.js';
import { MIN_PLAYERS } from '../config.js';
import game from '../game.js';

// What to do now, as one or more steps.
const STEPS = {
  talk:({ first }) => [
    'Look at your phone in secret. Everyone gets the same word from this list, except the faker, who isn’t told the word.',
    first + ' starts: ask anyone a question about the word, out loud. Whoever answers asks the next question.',
    'Listen for someone who doesn’t seem to know the word. When you’re ready, press “Vote now”.',
  ],
  accuse:() => ['On your phone, vote for the person you think is the faker. If the faker gets more votes than anyone else, they’re caught.'],
  wordguess:({ faker }) => [faker + ' is the faker, and you caught them! They can still score by picking the secret word on their phone.'],
  unmasked:(f) => [ENDINGS[f.ending](f)],
};
const ENDINGS = {
  caught:({ faker, guess }) => faker + ' was the faker. You caught them, and they ' + (guess ? 'wrongly guessed “' + guess + '”.' : 'didn’t guess the word.'),
  guessed:({ faker }) => faker + ' was the faker. You caught them, but they guessed the word!',
  escaped:({ faker }) => faker + ' was the faker, and got away because they didn’t have the most votes.',
  left:({ faker }) => faker + ' was the faker, but left the game. Nobody scores this round.',
};
let before = '';
function update(s) {
  const steps = (s.faker && STEPS[s.phase]?.(s.faker)) || [];
  $('fakersteps').hidden = !steps.length; $('fakersteps').className = steps.length > 1 ? 'numbered' : '';
  // Unchanged text stays in place, so a screen reader doesn't read it again.
  if ($('fakersteps').textContent !== steps.join('')) $('fakersteps').replaceChildren(...steps.map((step) => el('li', step)));
  if (before && before !== s.phase) {
    const tune = { accuse:[660, 660], wordguess:[392, 370, 349], unmasked:[523, 659, 784], fakerover:[523, 659, 784, 1047] }[s.phase] || [];
    tune.forEach((f, i) => setTimeout(() => beep(f, f, .28, 'triangle', .14), i * 150));
  }
  before = s.faker ? s.phase : '';
}
function voteCard({ name, by, faker }) {
  const card = el('div', name, faker ? 'card top' : 'card');
  card.append(el('small', by.length + (by.length === 1 ? ' vote: ' : ' votes: ') + by.join(', ')));
  return card;
}
export default {
  ...game,
  bodyClass: (s) => 'compact' + (s.phase === 'fakerover' ? '' : ' topic'),
  title: (s) => ({ talk:s.faker.topic, accuse:'Who is the faker?', wordguess:'What is the word, ' + s.faker.faker + '?', unmasked:'It was: ' + s.faker.word })[s.phase] || winnersLine(s),
  status: (s, left) => s.phase === 'fakerover' ? 'Final scores' : ['Round ' + s.faker.round + ' of ' + s.faker.rounds, s.phase === 'talk' ? '' : s.faker.topic, left].filter(Boolean).join(' · '),
  cards(s) {
    const { words, accused } = s.faker;
    if (s.phase === 'unmasked') return accused.length ? accused.map(voteCard) : [el('p', 'Nobody voted.')];
    return s.phase === 'fakerover' ? [] : words.map((word) => el('div', word, 'card'));
  },
  nextButton(s) {
    const { n, round, rounds } = s.faker, { phase } = s;
    if (phase === 'fakerover') return { label:'Play again', disabled:crewHere(s) < MIN_PLAYERS, click:() => post('start', { which:'faker' }) };
    return { label:{ talk:'Vote now', accuse:'Count the votes', wordguess:'Show the word', unmasked:round >= rounds ? 'Final scores' : 'Next round' }[phase], click:() => post('fakernext', { n, phase }) };
  },
  stopButton: () => ({ label:'End game', click:() => post('fakerstop', {}) }),
  rank,
  personTags: (s, p) => [p.done && el('span', 'voted', 'done'), !p.helper && el('span', p.score)].filter(Boolean),
  update,
  beat(left) { if (left <= 10) beep(left <= 3 ? 1100 : 800, 500, .05, 'triangle', .14); },
  goAway() { before = ''; $('fakersteps').hidden = true; },
};
