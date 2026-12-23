// The README picture. The readme-screenshots skill in .claude/skills/ explains how to take it.
export default {
  name: 'poker',
  background: '#0b3f34',
  // Leo bets on the first three cards, Noor raises, and the picture is Mia's turn. It starts again until Mia's hand uses a card
  // on the table and one of their own, so the phone outlines both.
  async play({ party, tap, until, wait }) {
    const p = await party(['Leo', 'Zara', 'Sam', 'Noor']);
    await p.start('poker');
    return until(async () => {
      const now = p.state().poker, turn = now?.stage === 'play' && now.seats.find((s) => s.turn);
      if (now?.stage === 'start') await p.host('pokernext', { stage: 'start' });
      if (!turn) return null;
      if (turn.name === 'Mia') {
        if (now.board.length < 3) { if (!await tap(p.phone, 'Check')) await tap(p.phone, 'Call'); return null; }
        await wait(900);
        if (await p.phone.run(`!!document.querySelector('.board .lit') && !!document.querySelector('.mine .lit')`)) return [await p.both()];
        await p.host('pokerstop'); await p.start('poker');
        return null;
      }
      const other = p.others.find((o) => o.state.name === turn.name), { options, move } = other.state.poker;
      const amount = now.board.length === 3 && { Leo: 40, Noor: 120 }[turn.name];
      if (options) await other.post('poker', { move: amount ? 'raise' : options.owed ? 'call' : 'check', amount, turn: move });
      return null;
    }, "a good hand for Mia in poker");
  },
};
