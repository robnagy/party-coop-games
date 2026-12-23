import { el } from '../../../platform/browser/dom.js';
import { post } from '../../../platform/browser/link.js';
import { buzz } from '../../../platform/browser/effects.js';
import { pressable } from '../../../platform/browser/pad.js';
import { main, message, needsDrawing, setHeader } from '../../../platform/browser/phone.js';
import { foodSvg } from './art.js';
import game from '../game.js';

const FOODNAME = { redapple:'Red apple', greenapple:'Green apple', banana:'Banana', carrot:'Carrot', strawberry:'Strawberry', blueberry:'Blueberry' };
function foodButton(food) {
  const b = el('button', null, { className:'food', type:'button', innerHTML:foodSvg(food) }); b.setAttribute('aria-label', FOODNAME[food]);
  return pressable(b, () => {
    buzz(15); post('feed', { food });
    b.firstChild.animate([{ transform:'none' }, { transform:'translateY(-22%) scale(1.12)' }, { transform:'none' }], { duration:350, easing:'ease-out' });
  });
}
export default {
  ...game,
  mainClass: (s) => s.monster.foods.length > 3 ? 'two' : '',
  // Little helpers feed the monster too, so this comes before their star.
  drawAll(s) {
    if (s.phase !== 'monster') return false;
    setHeader({ hidden:s.helper, name:s.name });
    if (needsDrawing('feed' + s.monster.foods, 'feed')) main.append(...s.monster.foods.map(foodButton));
    return true;
  },
  draw() { message('The monster is full!', 'Thank you for all the food.'); },
};
