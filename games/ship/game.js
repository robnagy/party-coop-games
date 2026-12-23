// Spaceship: one ship, and every phone controls a different part of it.
export default {
  id: 'ship',
  phases: { ship: { pausable: true, live: true }, shipover: { over: true } },
  menu: [
    { which: 'ship', name: 'Spaceship', about: 'Fly one ship together. Every phone controls one part, and jobs keep swapping.', players: '1 to 7 players', extra: 'more can share jobs', min: 1 },
    { which: 'practice', name: 'Spaceship practice', about: "Fly the ship alone, using the laptop's keyboard.", players: '1 player', extra: 'no phone needed', min: 0, needsKeyboard: true },
  ],
};
// Every job's button text and colour. Magnet and brake come last, because small crews do without them.
export const JOBS = { left:['← Turn left','#ffc23d'], right:['Turn right →','#ff9a62'], thrust:['↑ Engine','#ff7b88'], laser:['Laser','#7ee081'],
  shield:['Shield','#6cc8ff'], magnet:['Magnet','#c9a2ff'], brake:['Brake','#e9edf5'] };
