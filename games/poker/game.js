// Poker: Texas hold 'em with play chips. Phones show your own cards, the laptop shows the table.
export default {
  id: 'poker',
  phases: { poker: { pausable: true }, pokerover: { over: true } },
  menu: [{ which: 'poker', name: 'Poker', about: "Texas hold 'em with play chips. Your cards stay secret on your phone.", players: '2 to 10 players', extra: '', min: 2 }],
};
