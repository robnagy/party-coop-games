import { el } from '../../../platform/browser/dom.js';

const SUITS = { s:9824, h:9829, d:9830, c:9827 };
const suit = (c) => String.fromCharCode(SUITS[c[1]], 65038);
export function cardEl(c, extra) {
  const d = el('div', null, 'pc' + (c ? 'hd'.includes(c[1]) ? ' red' : '' : ' back') + (extra ? ' ' + extra : ''));
  if (!c) { d.setAttribute('aria-label', 'Hidden card'); return d; }
  d.append(el('b', c[0] === 'T' ? '10' : c[0]), el('span', suit(c))); return d;
}
export const num = (n) => n.toLocaleString('en-GB');
