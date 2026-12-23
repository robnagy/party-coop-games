import { $ } from './dom.js';

let audio = null;
export let master = null, muted = false;
try { muted = localStorage.getItem('party-muted') === 'yes'; } catch {}
export function sound() {
  if (!audio) { audio = new AudioContext(); master = audio.createGain(); master.gain.value = muted ? 0 : 1; master.connect(audio.destination); }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}
export function hush() { if (window.speechSynthesis) speechSynthesis.cancel(); }
function showMute() { $('mute').textContent = muted ? 'Sound: off' : 'Sound: on'; if (master) master.gain.value = muted ? 0 : 1; }
$('mute').onclick = () => {
  muted = !muted; try { localStorage.setItem('party-muted', muted ? 'yes' : 'no'); } catch {}
  if (muted) hush(); sound(); showMute(); beep(520, 780, .15, 'sine', .1);
};
showMute();
addEventListener('pointerdown', () => { try { sound(); } catch {} });
export function beep(from, to, time, type, volume) {
  try {
    sound();
    const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
    o.type = type || 'square'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
    v.gain.setValueAtTime(volume || .05, t); v.gain.exponentialRampToValueAtTime(.0001, t + time);
    o.connect(v).connect(master); o.start(t); o.stop(t + time);
  } catch {}
}
