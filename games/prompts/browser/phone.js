import { el } from '../../../platform/browser/dom.js';
import { post } from '../../../platform/browser/link.js';
import { errorLine, form, main, message } from '../../../platform/browser/phone.js';
import game from '../game.js';

function writeForm({ prompt, turn }) {
  const text = el('textarea', null, { maxLength:90, placeholder:'Your answer' });
  text.setAttribute('aria-label', 'Your answer');
  main.append(form(prompt, text, 'Send answer', (value) => post('answer', { turn, text:value })));
}
function voteButtons({ prompt, options }) {
  const error = errorLine();
  const buttons = options.map((o) => el('button', o.text, { className:'option', onclick:async () => {
    buttons.forEach((b) => b.disabled = true);
    const out = await post('vote', { option:o.id });
    if (out.error) { buttons.forEach((b) => b.disabled = false); error.textContent = out.error; }
  } }));
  main.append(el('h1', 'Pick your favourite'), el('p', prompt), ...buttons, error);
}
export default {
  ...game,
  header: (s) => ({ points:s.prompts.score + ' pts' }),
  key: ({ phase, prompts:q }) => [q.turn, q.answered, q.voted, q.place, phase === 'results' ? q.votes : 0],
  draw({ phase, prompts:q }) {
    if (phase === 'write') { if (q.answered) message('Answer sent', 'Waiting for everyone else.'); else writeForm(q); }
    else if (phase === 'vote') { if (q.voted) message('Vote counted', 'Look up for the results.'); else voteButtons(q); }
    else if (phase === 'final') message(q.place === 1 ? 'You won!' : 'You finished #' + q.place, q.score + ' points');
    else if (q.votes == null) message('No answer this time', 'The next round is coming up.');
    else message(q.votes === 1 ? '1 vote' : q.votes + ' votes', q.votes ? 'Nicely done.' : 'Tough crowd. Next round is yours.');
  },
};
