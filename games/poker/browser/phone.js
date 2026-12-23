import { el } from '../../../platform/browser/dom.js';
import { post } from '../../../platform/browser/link.js';
import { againButton, alertPlayer, errorLine, forgetDrawing, main, message, needsDrawing, setHeader } from '../../../platform/browser/phone.js';
import { cardEl, num } from './cards.js';
import { chipPiles } from './chips.js';
import game from '../game.js';

let betAt = -1, bet = 0, hideCards = false, rankOpen = false, myTurn = -1;
function row(cards, name, used) { const d = el('div', null, { className:'cards ' + name }); d.append(...cards.map((c) => cardEl(c, used && used.length && !used.includes(c) ? 'dim' : ''))); return d; }
function pokerMoves(k) {
  const o = k.options, box = el('div', null, { className:'moves' }), error = errorLine();
  const send = async (move, amount) => {
    box.querySelectorAll('button').forEach((b) => b.disabled = true);
    const out = await post('poker', { move, amount, turn:k.move });
    if (out.error) { error.textContent = out.error; box.querySelectorAll('button').forEach((b) => b.disabled = false); }
  };
  const two = el('div', null, { className:'two' + (o.owed ? '' : ' one') });
  if (o.owed) two.append(el('button', 'Fold', { className:'fold', onclick:() => send('fold') }));
  two.append(o.owed ? el('button', 'Call ' + num(o.owed) + (o.owed === k.chips ? ' (all in)' : ''), { className:'call', onclick:() => send('call') }) : el('button', 'Check', { className:'call', onclick:() => send('check') }));
  box.append(two);
  if (o.canRaise) {
    if (betAt !== k.move) { betAt = k.move; bet = o.min; }
    const go = el('button', '', { onclick:() => send('raise', bet) }), range = el('input', null, { type:'range', min:o.min, max:o.max, step:1 }); range.setAttribute('aria-label', 'Bet size');
    const set = (v) => { bet = v >= o.max ? o.max : Math.max(o.min, Math.min(o.max, Math.round(v / k.small) * k.small)); range.value = bet; go.textContent = bet === o.max ? 'All in: ' + num(k.chips) : (o.current ? 'Raise to ' : 'Bet ') + num(bet); };
    range.oninput = () => set(Number(range.value));
    // A pot-sized raise means: call first, then add the whole pot.
    const pot = k.pot + o.owed, quick = el('div', null, { className:'quick' });
    quick.append(...[['Smallest', o.min], ['Half pot', o.current + pot / 2], ['Pot', o.current + pot], ['All in', o.max]].map(([label, v]) => el('button', label, { type:'button', onclick:() => set(v) })));
    set(bet); if (o.min < o.max) box.append(range, quick); box.append(go);
  }
  box.append(error); return box;
}
function renderPoker(s) {
  const k = s.poker;
  setHeader({ name:s.name, msLeft:k.mine || k.stage === 'result' ? s.msLeft : 0 });
  if (k.mine && myTurn !== k.move) { myTurn = k.move; alertPlayer(); }
  if (!needsDrawing('poker' + JSON.stringify(k) + hideCards, 'felt')) return;
  const again = () => { forgetDrawing(); renderPoker(s); };
  if (!k.playing) {
    main.append(el('h1', k.rebuy ? "You're out of chips" : k.seat && !k.chips ? "You're out" : k.stage === 'start' && k.seat ? 'Take your seat' : k.stage === 'wait' ? 'Waiting for players' : "You're in the next hand"));
    if (k.rebuy) main.append(el('button', 'Get new chips', { onclick:() => post('rebuy') }));
    else main.append(el('p', k.seat && !k.chips ? 'Thanks for playing. You can follow along on the big screen.'  : k.stage === 'start' && k.seat ? 'You start with ' + num(k.chips) + ' chips. Your cards are on their way.' : 'You join when the next cards are dealt.'));
    return;
  }
  const done = k.stage === 'result';
  main.append(el('h1', k.mine ? 'Your turn' : done ? (k.won ? 'You win ' + num(k.won) + '!' : k.lines[0]) : k.folded ? 'You folded' : k.turn ? 'Waiting for ' + k.turn : 'Dealing'));
  if (k.board.length) main.append(row(k.board, 'board', hideCards ? [] : k.used));
  const own = el('div', null, { className:'own' }), side = el('div');
  side.append(el('p', hideCards ? 'Cards hidden' : k.folded ? '' : k.best, { className:'best' }), el('button', hideCards ? 'Show my cards' : 'Hide my cards', { className:'soft', onclick:() => { hideCards = !hideCards; again(); } }));
  own.append(row(hideCards ? [null, null] : k.cards, 'mine' + (k.folded ? ' folded' : ''), []), side); main.append(own);
  const facts = el('div', null, { className:'facts' });
  for (const [label, v] of [['Your chips', k.chips], ['Pot', k.pot], ['Your bet', k.bet]]) { const d = el('div'); d.append(el('small', label), el('b', num(v)), chipPiles(v)); facts.append(d); }
  main.append(facts);
  if (k.mine) main.append(pokerMoves(k));
  if (k.canShow) main.append(el('button', 'Show everyone my cards', { onclick:(e) => { e.currentTarget.disabled = true; post('reveal'); } }));
  if (k.shown) main.append(el('p', 'Everyone can see your cards on the big screen.'));
  if (k.rebuy) main.append(el('button', 'Get new chips', { onclick:() => post('rebuy') }));
  const help = el('details', null, { open:rankOpen }); help.ontoggle = () => { rankOpen = help.open; };
  const list = el('ol'); list.append(...['Royal flush: 10 to ace, one suit', 'Straight flush: five in a row, one suit', 'Four of a kind', 'Full house: three of a kind and a pair', 'Flush: five of one suit', 'Straight: five in a row', 'Three of a kind', 'Two pair', 'Pair', 'High card'].map((t) => el('li', t)));
  help.append(el('summary', 'Which hands are best?'), list); main.append(help);
}
export default {
  ...game,
  // A little helper has no cards, so they keep their star.
  drawAll(s) {
    if (s.phase !== 'poker' || !s.poker) return false;
    renderPoker(s); return true;
  },
  draw(s) {
    const k = s.poker;
    message(k.place === 1 ? 'You came first!' : k.place ? 'You came #' + k.place : 'Poker is over', k.place === 1 ? 'You finished with ' + num(k.chips) + ' chips.' : k.winner + ' came first. You finished with ' + num(k.chips) + ' chips.');
    againButton('New game');
  },
};
