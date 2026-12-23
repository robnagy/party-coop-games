import crypto from 'node:crypto';

export const newId = () => crypto.randomBytes(12).toString('hex');
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const pick = (list) => list[crypto.randomInt(list.length)];
export const clean = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
