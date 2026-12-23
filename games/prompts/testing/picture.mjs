// The README picture. The readme-screenshots skill in .claude/skills/ explains how to take it.
export default {
  name: 'write-and-vote',
  background: '#f0d9a4',
  // The prompt is fixed, because the answers below belong to it.
  changes: [['games/prompts/server/index.js', 'deck = shuffle(PROMPTS)', "deck = ['The least useful superpower']"]],
  async play({ party, until, wait }) {
    const p = await party(['Leo', 'Zara', 'Sam']);
    await p.start('prompts');
    await wait(600);
    await p.phone.run(`document.querySelector('main textarea, main input').value = 'Always knowing what time it is in Belgium'; document.querySelector('main form button').click()`);
    const answers = ['Turning invisible, but only when nobody is looking', 'Talking to furniture, but only in Latin', 'Flying at walking speed, two inches off the ground'];
    for (const [i, o] of p.others.entries()) await o.post('answer', { turn: o.state.prompts.turn, text: answers[i] });
    await until(() => p.state().phase === 'vote', 'the vote');
    await wait(700);
    return [await p.both()];
  },
};
