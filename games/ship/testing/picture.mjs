// The README picture. The readme-screenshots skill in .claude/skills/ explains how to take it.
export default {
  name: 'spaceship',
  background: '#26365c',
  async play({ party, wait, frames }) {
    const p = await party(['Leo', 'Zara', 'Sam']);
    await p.start('ship');
    let seq = 0;
    const loop = setInterval(() => {
      seq += 1;
      for (const o of p.others) o.post('hold', { seq, held: o.state.jobs.filter((j) => j === 'laser' || j === 'shield' || (j === 'thrust' && seq % 6 < 2) || (j === 'left' && seq % 9 < 1)) }).catch(() => {});
    }, 200);
    await wait(8200);
    const list = await frames(p, await p.phone.shot(), 8, 2200);
    clearInterval(loop);
    return list;
  },
};
