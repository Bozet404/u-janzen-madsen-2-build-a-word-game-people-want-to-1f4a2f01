// Letterfall sound: tiny WebAudio synth, no audio files. Every effect is
// one short oscillator blip, so the game stays silent-file-free and
// offline. The context is created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx) return ctx;
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  return ctx;
}

function blip(freq, dur, type = "sine", gain = 0.12, when = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === "suspended") void ac.resume();
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  catch() { blip(660, 0.09, "triangle", 0.1); },
  valid() { blip(523, 0.1, "sine", 0.12); blip(784, 0.16, "sine", 0.12, 0.09); },
  invalid() { blip(180, 0.18, "sawtooth", 0.07); },
  splash() { blip(220, 0.25, "sine", 0.12); blip(110, 0.3, "sine", 0.1, 0.05); },
  levelUp() { blip(523, 0.1, "triangle", 0.12); blip(659, 0.1, "triangle", 0.12, 0.08); blip(784, 0.18, "triangle", 0.12, 0.16); },
  freeze() { blip(880, 0.12, "sine", 0.1); blip(1174, 0.2, "sine", 0.1, 0.08); },
  gameOver() { blip(392, 0.2, "triangle", 0.12); blip(311, 0.25, "triangle", 0.12, 0.15); blip(233, 0.4, "triangle", 0.12, 0.3); },
  click() { blip(440, 0.05, "square", 0.05); },
};
