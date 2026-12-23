// The rumble of the ship's engine.
import { master, sound } from '../../../platform/browser/sound.js';

let rumble = null;
export function engine(on) {
  if (!on && !rumble) return;
  try {
    const audio = sound();
    if (!rumble) {
      const low = audio.createBiquadFilter(), len = audio.sampleRate * 2, buffer = audio.createBuffer(1, len, audio.sampleRate), d = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const noise = audio.createBufferSource(); noise.buffer = buffer; noise.loop = true;
      low.type = 'lowpass'; low.frequency.value = 240; rumble = audio.createGain(); rumble.gain.value = 0;
      noise.connect(low).connect(rumble).connect(master); noise.start();
    }
    rumble.gain.setTargetAtTime(on ? .3 : 0, audio.currentTime, .06);
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden) engine(false); });
