// Draw and guess: one person draws a secret word on their phone, and everyone else guesses it.
import { MIN_PLAYERS } from './config.js';

export default {
  id: 'sketch',
  phases: { choose: { pausable: true }, sketch: { pausable: true }, sketched: { pausable: true }, sketchover: { over: true } },
  menu: [{ which: 'sketch', name: 'Draw and guess', about: 'One person draws a secret word on their phone, and everyone else guesses it.', players: '3 to 12 players', extra: 'more can guess', min: MIN_PLAYERS }],
};
// The first colour is the pen you start with. The last one is the paper, so it works as a rubber.
export const COLORS = ['#17233c', '#d93a2b', '#ff9a3c', '#ffd23d', '#3aa655', '#3b82d6', '#8b5cc7', '#8a5a34', '#f4a6b8', '#ffffff'];
export const COLOR_NAMES = ['Black', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Brown', 'Pink', 'Rubber'];
export const SIZES = [9, 24, 64];
// A drawing is a square of SIDE by SIDE, kept as a list of steps:
// [START, x, y, colour, size], [MOVE, x, y], [UNDO] and [CLEAR].
export const SIDE = 1000;
export const START = 0, MOVE = 1, UNDO = 2, CLEAR = 3;
