import { FOODS } from '../foods.js';

export const FOODCOLOR = { red:'#e0392f', green:'#62b146', yellow:'#ffcf33', orange:'#f5842b', blue:'#4467c9' };
export const FOODKIND = Object.fromEntries(Object.entries(FOODS).map(([id, f]) => [id, [f.kind, f.color]]));
export const OUTLINE = ' stroke="#17233c" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
const ART = {
  apple: (c) => '<path d="M50 30C38 18 11 24 11 53C11 78 32 95 42 92C48 90 52 90 58 92C68 95 89 78 89 53C89 24 62 18 50 30Z" fill="' + c + '"' + OUTLINE + '/><path d="M50 31C50 21 53 13 58 8" fill="none"' + OUTLINE + '/><path d="M56 21C62 8 78 7 84 12C79 25 65 28 56 21Z" fill="#3f8f3a"' + OUTLINE + '/><path d="M24 48C25 40 30 36 35 35" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>',
  banana: (c) => '<path d="M17 18C17 64 50 92 89 76C94 73 92 66 87 65C59 68 38 47 31 14C28 8 17 10 17 18Z" fill="' + c + '"' + OUTLINE + '/><path d="M17 18C17 9 28 8 31 14L30 20L18 24Z" fill="#7a5a2b"' + OUTLINE + '/><path d="M27 36C36 60 54 74 76 73" fill="none" stroke="#d79a12" stroke-width="4" stroke-linecap="round"/>',
  carrot: (c) => '<path d="M50 32C44 20 34 16 28 8M50 32C50 20 50 12 50 4M50 32C56 20 66 16 72 8" fill="none" stroke="#3f8f3a" stroke-width="9" stroke-linecap="round"/><path d="M26 40C32 26 68 26 74 40C76 58 59 90 50 97C41 90 24 58 26 40Z" fill="' + c + '"' + OUTLINE + '/><path d="M29 50H43M71 58H58M38 72H48" fill="none" stroke="#b9560f" stroke-width="4" stroke-linecap="round"/>',
  strawberry: (c) => '<path d="M50 28C70 14 95 30 87 55C80 75 62 93 50 97C38 93 20 75 13 55C5 30 30 14 50 28Z" fill="' + c + '"' + OUTLINE + '/><path d="M24 24L42 21L50 6L58 21L76 24L62 34L50 45L38 34Z" fill="#3f8f3a"' + OUTLINE + '/><g fill="#ffe08a"><circle cx="30" cy="50" r="3"/><circle cx="50" cy="57" r="3"/><circle cx="70" cy="50" r="3"/><circle cx="38" cy="70" r="3"/><circle cx="62" cy="70" r="3"/><circle cx="50" cy="84" r="3"/></g>',
  blueberry: (c) => '<circle cx="50" cy="54" r="38" fill="' + c + '"' + OUTLINE + '/><path d="M50 22L56 32L67 30L63 41L70 50L58 50L50 59L42 50L30 50L37 41L33 30L44 32Z" fill="#2c438c"' + OUTLINE + '/><path d="M22 62C24 72 30 79 38 82" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>',
};
export const foodSvg = (food) => '<svg viewBox="0 0 100 100" aria-hidden="true">' + ART[FOODKIND[food][0]](FOODCOLOR[FOODKIND[food][1]]) + '</svg>';
