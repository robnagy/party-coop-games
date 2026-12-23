import { players, flow, isHere, hereCount, broadcast, setPhase, newId, shuffle, clean } from '../../../platform/server/api.js';
import game from '../game.js';
import { ROUNDS, WRITE_SECONDS, VOTE_SECONDS, MIN_PLAYERS, POINTS_PER_VOTE } from '../config.js';
import PROMPTS from './prompts.js';

const show = { round: 0, turn: 0, prompt: '', answers: [] };
let deck = [];

function start() {
  if (hereCount() < MIN_PLAYERS) return;
  for (const p of players.values()) p.prompts.score = 0;
  show.round = 0;
  startRound();
}
function startRound() {
  show.round += 1;
  dealPrompt();
}
function dealPrompt() {
  // Every prompt comes up once before any of them repeats, even across games.
  if (!deck.length) deck = shuffle(PROMPTS);
  show.turn += 1;
  show.prompt = deck.pop();
  show.answers = [];
  for (const p of players.values()) { p.prompts.answered = false; p.prompts.vote = null; }
  setPhase('write', WRITE_SECONDS, advance);
}
function showResults() {
  for (const a of show.answers) {
    a.votes = [...players.values()].filter((p) => p.prompts.vote === a.id).length;
    const author = players.get(a.by);
    if (author) author.prompts.score += a.votes * POINTS_PER_VOTE;
  }
  show.answers.sort((a, b) => b.votes - a.votes);
  setPhase('results');
}
function advance() {
  if (flow.phase === 'write') {
    if (show.answers.length < 2) return showResults();
    show.answers = shuffle(show.answers);
    setPhase('vote', VOTE_SECONDS, advance);
  } else if (flow.phase === 'vote') showResults();
  else if (flow.phase === 'results') {
    if (show.round >= ROUNDS) setPhase('final');
    else startRound();
  }
}
const canVote = (p) => show.answers.some((a) => a.by !== p.id);
function advanceIfEveryoneIsDone() {
  const here = [...players.values()].filter((p) => isHere(p) && !p.helper);
  if (!here.length) return;
  if (flow.phase === 'write' && here.every((p) => p.prompts.answered)) advance();
  else if (flow.phase === 'vote' && here.every((p) => p.prompts.vote || !canVote(p))) advance();
}

export default {
  ...game,
  start,
  newPlayer: () => ({ score: 0, answered: false, vote: null }),
  onLeave: advanceIfEveryoneIsDone,
  onRename(p) { for (const a of show.answers) if (a.by === p.id) a.name = p.name; },
  hostPlayer: (p) => ({ score: p.prompts.score, done: flow.phase === 'write' ? p.prompts.answered : flow.phase === 'vote' ? !!p.prompts.vote : false }),
  // Who wrote what stays secret until the votes are in.
  hostView: () => ({
    turn: show.turn, round: show.round, rounds: ROUNDS, prompt: show.prompt,
    answers: flow.phase === 'vote' ? show.answers.map((a) => ({ text: a.text }))
      : flow.phase === 'results' ? show.answers.map((a) => ({ text: a.text, name: a.name, votes: a.votes }))
      : [],
  }),
  phoneView(p) {
    const mine = show.answers.find((a) => a.by === p.id), { score, answered, vote } = p.prompts;
    return {
      turn: show.turn, prompt: show.prompt, score, answered, voted: !!vote,
      place: [...players.values()].filter((x) => x.prompts.score > score).length + 1,
      votes: flow.phase === 'results' && mine ? mine.votes : null,
      options: flow.phase === 'vote' ? show.answers.filter((a) => a.by !== p.id).map((a) => ({ id: a.id, text: a.text })) : [],
    };
  },
  blockedByPause: ['answer', 'vote', 'next', 'skip'],
  phoneActions: {
    answer(p, { turn, text }) {
      text = clean(text, 90);
      if (flow.phase !== 'write' || turn !== show.turn || p.prompts.answered) return { error: 'Too late for that prompt.' };
      if (!text) return { error: 'Write something first.' };
      p.prompts.answered = true;
      show.answers.push({ id: newId(), by: p.id, name: p.name, text, votes: 0 });
      broadcast();
      advanceIfEveryoneIsDone();
    },
    vote(p, { option }) {
      const answer = show.answers.find((a) => a.id === option);
      if (flow.phase !== 'vote' || p.prompts.vote || !answer || answer.by === p.id) return { error: 'That vote did not count.' };
      p.prompts.vote = option;
      broadcast();
      advanceIfEveryoneIsDone();
    },
  },
  hostActions: {
    // The phase is sent along so a click can't skip a phase that just started.
    next({ phase }) { if (phase === flow.phase && ['write', 'vote', 'results'].includes(phase)) advance(); },
    // Swaps the prompt for a new one. It stays the same round, with a fresh timer.
    skip({ turn }) { if (flow.phase === 'write' && turn === show.turn) dealPrompt(); },
  },
};
