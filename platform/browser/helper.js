import { el } from './dom.js';
import { post } from './link.js';
import { buzz } from './effects.js';
import { pressable } from './pad.js';

// Little helper: one big star that never changes, for a child too young to read.
const STAR = 'M50 4 L63 36 L97 39 L71 61 L79 95 L50 77 L21 95 L29 61 L3 39 L37 36 Z';
const STARCOLORS = ['#ffc23d','#ff7b88','#7ee081','#6cc8ff','#c9a2ff','#ff9a62'];
function starShape(color) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('viewBox', '0 0 100 100'); path.setAttribute('d', STAR); path.setAttribute('fill', color);
  path.setAttribute('stroke', color); path.setAttribute('stroke-width', '6'); path.setAttribute('stroke-linejoin', 'round');
  svg.append(path); return svg;
}
export function starButton() {
  const b = el('button', null, { id:'star', type:'button' }); b.setAttribute('aria-label', 'Star'); b.append(starShape(STARCOLORS[0]));
  let n = 0;
  const hit = (x, y) => {
    n += 1; const color = STARCOLORS[n % STARCOLORS.length], path = b.querySelector('path');
    path.setAttribute('fill', color); path.setAttribute('stroke', color);
    b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 110);
    const spark = starShape(STARCOLORS[(n + 2) % STARCOLORS.length]); spark.setAttribute('class', 'spark'); spark.style.left = x + 'px'; spark.style.top = y + 'px';
    document.body.append(spark); const a = Math.random() * 7;
    spark.animate([{ transform:'none', opacity:1 }, { transform:'translate(' + Math.cos(a) * 160 + 'px,' + Math.sin(a) * 160 + 'px) rotate(120deg) scale(.3)', opacity:0 }], { duration:700, easing:'ease-out' }).onfinish = () => spark.remove();
    buzz(15); post('star');
  };
  return pressable(b, hit);
}
