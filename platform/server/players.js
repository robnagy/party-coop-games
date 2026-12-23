import { players } from './state.js';

// A phone that locks for a few seconds still counts as being here.
export const isHere = (p) => p.streams.size > 0 || Date.now() - p.lastSeen < 20000;
export const hereCount = () => [...players.values()].filter((p) => isHere(p) && !p.helper).length;
export const nameTaken = (name, id) => [...players.values()].some((p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase());
