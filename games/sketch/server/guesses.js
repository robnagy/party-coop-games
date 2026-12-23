// Decides how good a guess is. Nothing here knows about phones or timers.
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[^a-z0-9 -]/g, '').replace(/-/g, ' ').replace(/^ *(a|an|the) /, '').replace(/ +/g, ' ').trim();
const joined = (text) => text.replaceAll(' ', '');
// How many letters have to be added, removed or changed to turn one word into the other.
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
export function judge(guess, word) {
  const said = plain(guess), answer = plain(word), extra = said.split(' ').length - answer.split(' ').length;
  if (joined(said) === joined(answer)) return 'right';
  // "a big cat" is right for "cat", but a list of guesses is not.
  if (extra > 0 && ` ${said} `.includes(` ${answer} `)) return extra <= 2 ? 'right' : 'near';
  const length = joined(answer).length, slips = length >= 8 ? 2 : length >= 4 ? 1 : 0;
  const parts = [joined(said), ...said.split(' ')];
  return slips && parts.some((part) => distance(part, joined(answer)) <= slips) || joined(said) === `${joined(answer)}s` ? 'near' : 'wrong';
}
// The word with only some of its letters filled in. Letters are counted without the spaces.
export function blanks(word, open) {
  let i = -1;
  return [...word].map((c) => (c === ' ' ? ' ' : open.includes(++i) ? c : '_')).join('');
}
