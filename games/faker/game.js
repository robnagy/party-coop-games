// Spot the faker: everyone knows the secret word except one person, who has to blend in.
import { MIN_PLAYERS } from './config.js';

export default {
  id: 'faker',
  // First everyone talks, then they accuse someone. A faker who is caught may still guess the word.
  phases: { talk: { pausable: true }, accuse: { pausable: true }, wordguess: { pausable: true }, unmasked: {}, fakerover: { over: true } },
  menu: [{ which: 'faker', name: 'Spot the faker', about: 'Everyone knows the secret word except one person. Ask questions to find out who.', players: '3 to 12 players', extra: 'best with 4 or more', min: MIN_PLAYERS }],
};
