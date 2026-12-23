import { FOODS } from '../foods.js';

// The README picture. The readme-screenshots skill in .claude/skills/ explains how to take it.
export default {
  name: 'feed-the-monster',
  background: '#f4c9b4',
  // The fourth order is for three things. The picture is just after the first bite.
  async play({ party, until, wait }) {
    const p = await party(['Leo', 'Zara']);
    await p.start('monster');
    await until(async () => {
      const { monster } = p.state();
      if (!monster?.order) return false;
      const [part] = monster.order.parts, fits = (f) => (!part.kind || FOODS[f].kind === part.kind) && (!part.color || FOODS[f].color === part.color);
      const food = Object.keys(FOODS).find(fits), owner = p.others.find((o) => o.state.monster?.foods.includes(food));
      if (monster.n === 4) await wait(1500);
      if (owner) await owner.post('feed', { food });
      else await p.phone.run(`fetch('/api/feed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: localStorage.getItem('party-id'), food: '${food}' }) }).then((r) => r.ok)`);
      await wait(900);
      return monster.n === 4;
    }, 'the fourth order');
    return [await p.both()];
  },
};
