import { players, flow, isHere, hereCount, broadcast, setPhase, shuffle, pick } from '../../../platform/server/api.js';
import game from '../game.js';
import { MIN_PLAYERS, ROUNDS, TALK_SECONDS, ACCUSE_SECONDS, GUESS_SECONDS, POINTS_FOR_SPOTTING, POINTS_FOR_ESCAPING, POINTS_FOR_GUESSING } from '../config.js';
import TOPICS from './topics.js';

// n is different for every round, also across games. ending is caught, escaped, guessed or left.
const show = { n: 0, round: 0, topic: '', words: [], word: '', faker: null, first: '', accused: [], ending: '', guess: '' };
let deck = [];

const inRound = () => [...players.values()].filter((p) => p.faker.round === show.n);

function start() {
  if (hereCount() < MIN_PLAYERS) return;
  for (const p of players.values()) p.faker.score = 0;
  show.round = 0;
  startRound();
}
function startRound() {
  // Phones often lock while people talk, so someone who is away still takes part.
  const everyone = [...players.values()].filter((p) => !p.helper), here = everyone.filter(isHere);
  if (here.length < 1 || everyone.length < MIN_PLAYERS) return finish();
  // Every topic comes up once before any of them repeats, even across games.
  if (!deck.length) deck = shuffle(Object.keys(TOPICS));
  const topic = deck.pop();
  Object.assign(show, { n: show.n + 1, round: show.round + 1, topic, words: TOPICS[topic], word: pick(TOPICS[topic]), faker: pick(here), first: pick(here), accused: [], ending: '', guess: '' });
  for (const p of players.values()) Object.assign(p.faker, { round: p.helper ? 0 : show.n, vote: null, gained: 0 });
  setPhase('talk', TALK_SECONDS, startVote);
}
function startVote() { setPhase('accuse', ACCUSE_SECONDS, countVotes); }
function countVotes() {
  const voters = inRound();
  show.accused = voters.map((p) => ({ player: p, by: voters.filter((v) => v.faker.vote === p.key) })).filter((a) => a.by.length).sort((a, b) => b.by.length - a.by.length);
  const [most, next] = show.accused;
  // A tie lets the faker escape.
  if (most?.player === show.faker && most.by.length > (next?.by.length || 0)) setPhase('wordguess', GUESS_SECONDS, () => unmask('caught'));
  else unmask('escaped');
}
function unmask(ending) {
  show.ending = ending;
  const give = (p, points) => { p.faker.gained += points; p.faker.score += points; };
  if (ending !== 'left') for (const p of show.accused.find((a) => a.player === show.faker)?.by || []) give(p, POINTS_FOR_SPOTTING);
  if (ending === 'escaped') give(show.faker, POINTS_FOR_ESCAPING);
  if (ending === 'guessed') give(show.faker, POINTS_FOR_GUESSING);
  setPhase('unmasked');
}
function finish() { setPhase('fakerover'); }
const inPlay = () => ['talk', 'accuse', 'wordguess'].includes(flow.phase);
function moveOn() {
  if (!inPlay()) return;
  if (!players.has(show.faker.id)) unmask('left');
  else if (flow.phase === 'accuse' && inRound().every((p) => p.faker.vote)) countVotes();
}

export default {
  ...game,
  start,
  newPlayer: () => ({ score: 0, round: 0, vote: null, gained: 0 }),
  onLeave: moveOn,
  hostPlayer: (p) => ({ score: p.faker.score, done: flow.phase === 'accuse' && !!p.faker.vote }),
  // The main screen learns who the faker is after the vote, and the word when the round is over.
  hostView: () => ({
    n: show.n, round: show.round, rounds: ROUNDS, topic: show.topic, words: show.words, first: show.first?.name || '',
    faker: ['wordguess', 'unmasked'].includes(flow.phase) ? show.faker.name : '',
    word: flow.phase === 'unmasked' ? show.word : '', ending: show.ending, guess: show.guess,
    accused: ['wordguess', 'unmasked'].includes(flow.phase) ? show.accused.map(({ player, by }) => ({ name: player.name, by: by.map((v) => v.name), faker: player === show.faker })) : [],
  }),
  phoneView(p) {
    const { score, vote, gained } = p.faker, playing = p.faker.round === show.n, me = playing && p === show.faker, over = flow.phase === 'unmasked';
    return {
      n: show.n, playing, me, topic: show.topic, score, gained, voted: !!vote, ending: show.ending,
      word: over || (playing && !me && inPlay()) ? show.word : '',
      faker: over || flow.phase === 'wordguess' ? show.faker.name : '',
      people: playing && flow.phase === 'accuse' ? inRound().filter((x) => x !== p).map((x) => ({ key: x.key, name: x.name })) : [],
      words: me && flow.phase === 'wordguess' ? show.words : [],
      place: [...players.values()].filter((x) => x.faker.score > score).length + 1,
    };
  },
  blockedByPause: ['accuse', 'fakerword', 'fakernext'],
  phoneActions: {
    accuse(p, { n, key }) {
      if (flow.phase !== 'accuse' || n !== show.n || p.faker.round !== n || p.faker.vote || key === p.key || !inRound().some((x) => x.key === key)) return { error: 'That vote did not count.' };
      p.faker.vote = key;
      broadcast();
      moveOn();
    },
    fakerword(p, { n, word }) {
      if (flow.phase !== 'wordguess' || n !== show.n || p !== show.faker || !show.words.includes(word)) return { error: 'Too late for that one.' };
      show.guess = word;
      unmask(word === show.word ? 'guessed' : 'caught');
    },
  },
  hostActions: {
    // The number and phase are sent along so a second click can't skip the next step as well.
    fakernext({ n, phase }) {
      if (n !== show.n || phase !== flow.phase) return;
      if (phase === 'talk') startVote();
      else if (phase === 'accuse') countVotes();
      else if (phase === 'wordguess') unmask('caught');
      else if (phase === 'unmasked') { if (show.round >= ROUNDS) finish(); else startRound(); }
    },
    fakerstop() { if (inPlay() || flow.phase === 'unmasked') finish(); },
  },
};
