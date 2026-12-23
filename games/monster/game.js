// Feed the monster: a counting and colours game for a child of about 3.
export default {
  id: 'monster',
  phases: { monster: { pausable: true, stoppable: true }, monsterover: { over: true } },
  // A little helper can play with the monster, but can't make up the numbers elsewhere.
  menu: [{ which: 'monster', name: 'Feed the monster', about: 'Counting and colours for a child of about 3, with grown-ups helping.', players: '1 to 6 players', extra: 'more can share foods', min: 1, helpersCount: true }],
};
