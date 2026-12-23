// The sounds of the table, made from scratch so there are no sound files to load.
import { master, sound } from '../../../platform/browser/sound.js';

// Browsers hold sound back until the first click. Notes planned before that would all play at once later.
function ready() { try { const audio = sound(); return audio.state === 'running' ? audio : null; } catch { return null; } }
function tone(audio, at, from, to, time, volume) {
  const o = audio.createOscillator(), v = audio.createGain();
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + time);
  v.gain.setValueAtTime(volume, at); v.gain.exponentialRampToValueAtTime(.0001, at + time);
  o.connect(v).connect(master); o.start(at); o.stop(at + time);
}
function hiss(audio, at, frequency, time, volume) {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * time), audio.sampleRate), d = buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const noise = audio.createBufferSource(), band = audio.createBiquadFilter(), v = audio.createGain();
  noise.buffer = buffer; band.type = 'bandpass'; band.frequency.value = frequency; v.gain.value = volume;
  noise.connect(band).connect(v).connect(master); noise.start(at);
}
export function clink(count, delay = 0) {
  const audio = ready(); if (!audio) return;
  let at = audio.currentTime + delay;
  for (let i = 0; i < count; i++) {
    const pitch = 2700 + Math.random() * 900, volume = .05 + Math.random() * .04;
    tone(audio, at, pitch, pitch * .97, .07, volume); tone(audio, at, pitch * 1.83, pitch * 1.8, .04, volume * .6); hiss(audio, at, 5200, .02, volume * 3);
    at += .035 + Math.random() * .04;
  }
}
export function knock() {
  const audio = ready(); if (!audio) return;
  for (const wait of [0, .13]) { tone(audio, audio.currentTime + wait, 210, 90, .09, .3); hiss(audio, audio.currentTime + wait, 700, .03, .25); }
}
export function slide() { const audio = ready(); if (audio) hiss(audio, audio.currentTime, 2400, .22, .3); }
export function flick() { const audio = ready(); if (audio) hiss(audio, audio.currentTime, 3000, .07, .3); }
export function shuffle() {
  const audio = ready(); if (!audio) return;
  for (const start of [0, .43]) for (let i = 0; i < 16; i++) hiss(audio, audio.currentTime + start + i * .021, 2600 + i * 90, .03, .16 + Math.random() * .1);
}
