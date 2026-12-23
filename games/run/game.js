// Dodge duel: two runners race side by side. Jump, duck and shoot to be the last one standing.
export default {
  id: 'run',
  phases: { run: { pausable: true, live: true, stoppable: true }, runover: { over: true } },
  menu: [{ which: 'run', name: 'Dodge duel', about: 'Jump, duck and shoot in a split-screen race. The last one standing wins.', players: '1 or 2 players', extra: 'others take turns', min: 0, minOnTv: 1 }],
};
export const JOBS = { jump:['Jump','#ffc23d'], duck:['Duck','#6cc8ff'], shoot:['Shoot','#ff7b88'] };
