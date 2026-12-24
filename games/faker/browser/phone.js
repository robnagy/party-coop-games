import { el } from '../../../platform/browser/dom.js';
import { post } from '../../../platform/browser/link.js';
import { alertPlayer, errorLine, main, message } from '../../../platform/browser/phone.js';
import game from '../game.js';

// The secret starts covered, and looks the same for everyone until it's uncovered, so a neighbour learns nothing from a glance.
function secretCard({ me, topic, word }) {
  const card = el('div', '', { className:'secret' });
  const button = el('button', '', { type:'button' });
  let open = false;
  const show = () => {
    card.replaceChildren(...(open ? me ? [el('b', 'You are the faker!'), el('span', 'Everyone else knows the secret word. Pretend you do too, and work out which word on the main screen it is.')] : [el('span', 'The secret word is'), el('b', word), el('span', 'One person doesn’t know it. Show that you do, without giving the word away.')] : [el('span', 'Make sure nobody else can see your phone.')]));
    button.textContent = open ? 'Hide it' : 'Show my secret';
  };
  button.onclick = () => { open = !open; show(); };
  show(); alertPlayer();
  main.append(el('h1', topic), card, button, el('p', 'If someone asks you a question, answer out loud. Then ask someone else.'));
}
// Buttons to choose one thing. They come back if the server refuses the choice.
function choices(title, text, list, send) {
  const error = errorLine();
  const buttons = list.map(({ label, value }) => el('button', label, { className:'option', onclick:async () => {
    buttons.forEach((b) => { b.disabled = true; });
    const out = await send(value);
    if (out.error) { buttons.forEach((b) => { b.disabled = false; }); error.textContent = out.error; }
  } }));
  const grid = el('div', '', { className:'pairs' }); grid.append(...buttons);
  main.append(el('h1', title), el('p', text), grid, error);
}
const points = (n) => n + ' points';
export default {
  ...game,
  header: (s) => ({ points:s.faker.score + ' pts' }),
  key: ({ phase, faker:f }) => [f.n, f.playing, f.voted, f.people, phase === 'fakerover' ? f.place : 0],
  draw({ phase, faker:f }) {
    if (phase === 'fakerover') message(f.place === 1 ? 'You won!' : 'You finished #' + f.place, points(f.score));
    else if (!f.playing) message('You’re in', 'You can play from the next round.');
    else if (phase === 'talk') secretCard(f);
    else if (phase === 'accuse') {
      if (f.voted) message('Vote counted', 'Waiting for everyone else.');
      else choices('Who is the faker?', f.me ? 'It’s you! Vote for someone else, so nobody notices.' : 'Tap the person who didn’t seem to know the word. You can’t change your vote.', f.people.map((p) => ({ label:p.name, value:p.key })), (key) => post('accuse', { n:f.n, key }));
    } else if (phase === 'wordguess') {
      if (f.me) choices('You were caught!', 'You can still score. Which one is the secret word?', f.words.map((word) => ({ label:word, value:word })), (word) => post('fakerword', { n:f.n, word }));
      else message(f.faker + ' was the faker!', 'They get one guess at the secret word. Watch the main screen.');
    } else message(f.me ? { caught:'You were caught', guessed:'You guessed it!', escaped:'You got away with it!' }[f.ending] : 'It was ' + f.faker, 'The word was “' + f.word + '”. ' + (f.gained ? 'You got ' + points(f.gained) + '.' : 'No points this time.'));
  },
};
