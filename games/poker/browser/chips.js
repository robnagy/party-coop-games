import { el } from '../../../platform/browser/dom.js';

// Value, edge colour, face colour.
const CHIPS = [[5000, '#d99a00', '#ffc23d'], [1000, '#c9601a', '#f08a3c'], [500, '#5b2a86', '#7d46b0'], [100, '#15181f', '#343a48'], [50, '#1b4fa0', '#3173d6'], [10, '#a3231a', '#d93a2b'], [5, '#17703a', '#25994f'], [1, '#b9bfca', '#e9ecf1']];
const PILE = 5, MOST = 15;
// The number of chips depends only on the amount, so more money never looks like a smaller pile. Their values only pick the colours.
export function chipsFor(amount) {
  const count = Math.min(MOST, Math.ceil(Math.sqrt(amount) / 4)), out = [];
  for (const [value] of CHIPS) for (; amount >= value; amount -= value) out.push(value);
  while (out.length < count) {
    let last = out.length - 1; while (out[last] === 1) last -= 1;
    const smaller = CHIPS[CHIPS.findIndex((c) => c[0] === out[last]) + 1][0];
    out.splice(last, 1, ...Array(out[last] / smaller).fill(smaller));
  }
  return out.slice(0, count);
}
function pileSvg(values) {
  const height = 20 + values.length * 6;
  const chips = values.map((value, i) => {
    const [, edge, face] = CHIPS.find((c) => c[0] === value), y = height - 16 - i * 6, mark = value === 1 ? '#5b6474' : '#fff';
    const side = `d="M2 ${y + 3}a18 8 0 0 0 36 0" fill="none" stroke-width="6"`;
    return `<path ${side} stroke="${edge}"/><path ${side} stroke="${mark}" stroke-dasharray="5 7" stroke-dashoffset="${i % 2 * 5}"/><path d="M2 ${y + 6}a18 8 0 0 0 36 0" fill="none" stroke="#000" stroke-opacity=".35"/>
      <ellipse cx="20" cy="${y}" rx="18.5" ry="8.5" fill="${face}"/><ellipse cx="20" cy="${y}" rx="15.5" ry="6.6" fill="none" stroke="${mark}" stroke-width="2.6" stroke-dasharray="6 6"/><ellipse cx="20" cy="${y}" rx="10" ry="4" fill="${edge}"/>`;
  });
  return `<svg viewBox="0 0 40 ${height}">${chips.join('')}</svg>`;
}
export function chipPiles(amount, most = MOST) {
  const box = el('div', null, 'chips'), values = chipsFor(amount).slice(0, most); box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < values.length; i += PILE) box.insertAdjacentHTML('beforeend', pileSvg(values.slice(i, i + PILE)));
  return box;
}
