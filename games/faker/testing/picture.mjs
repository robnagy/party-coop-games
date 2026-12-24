// The README picture. The readme-screenshots skill in .claude/skills/ explains how to take it.
export default {
  name: 'spot-the-faker',
  background: '#e6cfe3',
  // Starts again until Mia is the faker, with her secret uncovered on her phone.
  async play({ party, tap, until, wait }) {
    const p = await party(['Leo', 'Zara', 'Sam', 'Noor']);
    await p.start('faker');
    await until(async () => {
      if (!await tap(p.phone, 'Show my secret')) return false;
      if (await p.phone.run(`document.querySelector('.secret').textContent.includes('You are the faker')`)) return true;
      await p.host('fakerstop'); await p.start('faker');
      return false;
    }, 'Mia to be the faker');
    await wait(900);
    return [await p.both()];
  },
};
