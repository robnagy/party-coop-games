// Write and vote: everyone answers a prompt, then votes for the best one.
import { MIN_PLAYERS } from './config.js';

export default {
  id: 'prompts',
  phases: { write: { pausable: true }, vote: { pausable: true }, results: {}, final: { over: true } },
  menu: [{ which: 'prompts', name: 'Write and vote', about: 'Everyone writes a funny answer to the same prompt, then votes for the best.', players: '3 to 60 players', extra: '', min: MIN_PLAYERS }],
};
