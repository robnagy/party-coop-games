// The main screen's link to the server: the latest state, and how to ask for something.
import { clock } from './clock.js';

export const TV = document.documentElement.dataset.screen === 'tv';
export let state = null, endsAt = 0;
export function setState(next) { state = next; endsAt = next && next.msLeft ? clock() + next.msLeft : 0; }
export const post = (action, data) => fetch('/host/' + action, { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(data) }).catch(() => {});
export const crewHere = (s) => s.players.filter((p) => p.here && !p.helper).length;
