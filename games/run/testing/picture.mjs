// The README picture. The readme-screenshots skill in .claude/skills/ explains how to take it.
export default {
  name: 'dodge-duel',
  background: '#f3c98d',
  async play({ party, tap, wait, frames }) {
    const p = await party(['Leo']);
    await p.start('run');
    await wait(7500);
    const phone = await p.phone.shot(), presses = { jump: 0, shoot: 0 };
    let seq = 0;
    const loop = setInterval(() => {
      seq += 1; if (seq % 4 === 0) presses.jump += 1; if (seq % 3 === 0) presses.shoot += 1;
      p.others[0].post('hold', { seq, held: [], presses }).catch(() => {});
      if (seq % 5 === 0) tap(p.phone, 'Jump').catch(() => {});
    }, 220);
    const list = await frames(p, phone, 8, 1100);
    clearInterval(loop);
    return list;
  },
};
