import { holdButton } from '../../../platform/browser/pad.js';
import { againButton, main, message } from '../../../platform/browser/phone.js';
import game, { JOBS } from '../game.js';

const racing = (s) => s.phase === 'run' && s.jobs.length > 0;
function raceOver(run) {
  const w = run.winner, mine = run.seat >= 0;
  if (run.line) message(run.seconds + (run.seconds === 1 ? ' second' : ' seconds'), run.line);
  else message(w < 0 ? "It's a draw!" : mine && w === run.seat ? 'You won!' : run.names[w] + ' won!', mine && w >= 0 && w !== run.seat ? 'So close. Try again?' : 'Ready for the next race?');
  againButton(run.line ? 'Again!' : 'Next race!');
}
export default {
  ...game,
  mainClass: (s) => racing(s) ? 'pad' : '',
  bodyClass: (s) => racing(s) ? 'cabin' : '',
  key: (s) => [s.run.n, s.run.seat, s.run.names.length],
  draw(s) {
    const { names } = s.run;
    if (s.phase === 'runover') raceOver(s.run);
    else if (racing(s)) main.append(...s.jobs.map((job) => holdButton(job, JOBS[job])));
    else if (names.length < 2) message(names[0] + ' is running solo', 'You can race in the next one.');
    else message(names[0] + ' against ' + names[1], 'Cheer them on. The winner stays, and the loser swaps out.');
  },
};
