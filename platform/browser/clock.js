// Game time on the main screen: it stops during a pause, so nothing moves or runs out.
let frozenFor = 0;
export let frozenAt = 0;
export function clock() { return (frozenAt || Date.now()) - frozenFor; }
export function freeze(on) {
  if (on && !frozenAt) frozenAt = Date.now();
  else if (!on && frozenAt) { frozenFor += Date.now() - frozenAt; frozenAt = 0; }
}
