import { $, el } from '../../../platform/browser/dom.js';
import { clock } from '../../../platform/browser/clock.js';
import { post, state } from '../../../platform/browser/session.js';
import { beep, muted } from '../../../platform/browser/sound.js';
import { FOODCOLOR, FOODKIND, OUTLINE, foodSvg } from './art.js';
import { NUMBERS } from '../foods.js';
import game from '../game.js';

let orderShown = '', saidAt = 0, repeats = 0, mood = 0;
const synth = window.speechSynthesis;
function englishVoice() {
  // Voices stored on the laptop come first, because they work without internet.
  const list = synth ? synth.getVoices().filter((v) => /^en/i.test(v.lang)) : [];
  return list.find((v) => v.localService && /GB/i.test(v.lang)) || list.find((v) => v.localService) || list[0];
}
if (synth) synth.addEventListener('voiceschanged', () => { if (state) $('novoice').hidden = state.phase !== 'monster' || !!englishVoice(); });
function say(text) {
  saidAt = clock(); const voice = englishVoice();
  if (!voice || muted) return;
  synth.cancel(); const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang; u.rate = .85; u.pitch = 1.25; synth.speak(u);
}
const orderLine = () => 'Please may I have ' + state.monster.order.text + '?';
function sayOrder() { say(orderLine()); }
function face(name, ms) { clearTimeout(mood); $('beast').setAttribute('class', name); if (ms) mood = setTimeout(() => $('beast').setAttribute('class', ''), ms); }
function drawPlate() {
  const slots = [];
  for (const part of state.monster.order.parts) for (let i = 0; i < part.need; i++) {
    const got = part.items[i], slot = el('div', '', 'slot');
    if (got) { slot.innerHTML = foodSvg(got); slot.append(el('b', i + 1)); if (i === part.items.length - 1) slot.classList.add('got'); }
    else if (part.kind) {
      const match = Object.keys(FOODKIND).filter((f) => FOODKIND[f][0] === part.kind && (!part.color || FOODKIND[f][1] === part.color));
      slot.innerHTML = foodSvg(match[0]); slot.classList.add('wait'); if (match.length > 1) slot.classList.add('gray');
    } else slot.innerHTML = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="' + FOODCOLOR[part.color] + '"' + OUTLINE + '/></svg>';
    slots.push(slot);
  }
  $('plate').replaceChildren(...slots);
}
function eat(e) {
  const m = $('mouth').getBoundingClientRect(), x = m.left + m.width / 2, y = m.top + m.height / 2;
  const bite = el('div', '', 'fly'); bite.innerHTML = foodSvg(e.food); bite.style.left = x + 'px'; bite.style.top = y + 'px'; document.body.append(bite);
  face('open'); repeats = 0; saidAt = clock(); const order = state.monster.order;
  bite.animate([{ transform:'translate(0,' + (innerHeight - y + 90) + 'px) rotate(-200deg)' }, { transform:'none' }], { duration:480, easing:'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => {
    if (!state.monster || state.monster.order.text !== order.text) { bite.remove(); return; }
    if (e.right) {
      bite.remove(); face('chew', 900); drawPlate(); beep(330 + e.count * 70, 500 + e.count * 90, .14, 'triangle', .1);
      if (!order.done) say(NUMBERS[e.count] + '.');
      else {
        say(NUMBERS[e.count] + '! Yum yum! Thank you!');
        setTimeout(() => { face('happy', 3000); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, f, .22, 'triangle', .1), i * 120)); }, 950);
      }
    } else {
      face('yuck', 1500); beep(260, 120, .3, 'sine', .12);
      bite.animate([{ transform:'none', opacity:1 }, { transform:'translate(' + innerWidth * .4 + 'px,-160px) rotate(420deg)', opacity:0 }], { duration:750, easing:'ease-out' }).onfinish = () => bite.remove();
      say((e.enough ? "That's enough of those!" : "Oops! That's " + e.name + '.') + ' ' + orderLine());
    }
  };
}
function update(s) {
  $('monster').hidden = !s.monster; $('novoice').hidden = s.phase !== 'monster' || !!englishVoice();
  const key = s.monster ? s.phase + s.monster.n : '';
  if (key === orderShown) return;
  const was = orderShown; orderShown = key; repeats = 0;
  if (!s.monster) { if (was && synth) synth.cancel(); face(''); return; }
  if (s.phase === 'monster') { face(''); drawPlate(); say((s.monster.n === 1 ? "Hello! I'm a hungry monster. " : '') + orderLine()); }
  else { $('plate').replaceChildren(); face('happy', 3600); beep(150, 65, .6, 'sawtooth', .1); say("Excuse me! I'm full. Thank you for feeding me!"); }
}
// Asks again after a quiet spell, but only twice, so it never nags.
setInterval(() => {
  if (!state || state.paused || state.phase !== 'monster' || state.monster.order.done || repeats >= 2 || clock() - saidAt < 14000) return;
  repeats += 1; sayOrder();
}, 1000);
export default {
  ...game,
  bodyClass: () => 'feeding',
  title: (s) => s.phase === 'monster' ? 'Please may I have ' + s.monster.order.text + '?' : 'All full!',
  status: (s) => s.phase === 'monster' ? 'Order ' + s.monster.n + ' of ' + s.monster.total : 'Well done, everyone',
  nextButton: (s) => s.phase === 'monster' ? { label:'Say it again', click:sayOrder } : { label:'Feed it again', click:() => post('start', { which:'monster' }) },
  stopButton: () => ({ label:'Stop', pausedLabel:'Stop this game', click:() => post('lobby', {}) }),
  update,
  message(data) { if (data.eat && state.monster) { state.monster.order = data.order; eat(data.eat); } },
  goAway() { orderShown = ''; },
};
