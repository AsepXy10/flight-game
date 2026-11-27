// Merapi Ridge Run — synthesized sound, no audio files.
// Everything is a WebAudio oscillator or filtered noise built at run time:
// the engine hum follows the throttle, wind follows the speed, and the ring,
// landing and crash are short blips. Nothing is fetched, nothing is stored.

export function newAudio() {
  return {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    windSrc: null,
    windGain: null,
    windFilter: null,
    started: false,
  };
}

// Create the audio graph on the first user gesture (browsers require one).
export function ensureAudio(audio) {
  if (audio.started) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  audio.ctx = ctx;

  // Engine: two detuned saws through a low-pass, pitched by the throttle.
  audio.engineOsc = ctx.createOscillator();
  audio.engineOsc.type = 'sawtooth';
  audio.engineOsc.frequency.value = 55;
  const engineOsc2 = ctx.createOscillator();
  engineOsc2.type = 'sawtooth';
  engineOsc2.frequency.value = 55 * 1.005;
  audio.engineGain = ctx.createGain();
  audio.engineGain.gain.value = 0;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 320;
  audio.engineOsc.connect(engineFilter);
  engineOsc2.connect(engineFilter);
  engineFilter.connect(audio.engineGain);
  audio.engineGain.connect(ctx.destination);
  audio.engineOsc.start();
  engineOsc2.start();
  audio.engineOsc2 = engineOsc2;

  // Wind: looped white noise through a band-pass, loud when fast.
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  audio.windSrc = ctx.createBufferSource();
  audio.windSrc.buffer = buf;
  audio.windSrc.loop = true;
  audio.windFilter = ctx.createBiquadFilter();
  audio.windFilter.type = 'bandpass';
  audio.windFilter.frequency.value = 700;
  audio.windGain = ctx.createGain();
  audio.windGain.gain.value = 0;
  audio.windSrc.connect(audio.windFilter);
  audio.windFilter.connect(audio.windGain);
  audio.windGain.connect(ctx.destination);
  audio.windSrc.start();

  audio.started = true;
}

// Called every frame: the engine and the wind follow the aircraft.
export function updateAudio(audio, plane) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime;
  const rpm = 42 + plane.throttle * 78 + (plane.boosting ? 26 : 0);
  audio.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
  audio.engineOsc2.frequency.setTargetAtTime(rpm * 1.005, t, 0.08);
  const loud = plane.onGround ? 0.015 : 0.028 + plane.throttle * 0.05;
  audio.engineGain.gain.setTargetAtTime(plane.fuel > 0 ? loud : 0, t, 0.1);
  const wind = Math.min(1, plane.speed / 92) * (plane.onGround ? 0.2 : 1);
  audio.windGain.gain.setTargetAtTime(wind * 0.05, t, 0.15);
  audio.windFilter.frequency.setTargetAtTime(420 + plane.speed * 9, t, 0.15);
}

// A short two-note chime when a ring is threaded.
export function ringChime(audio) {
  blip(audio, 880, 0.09, 0.12);
  setTimeout(() => blip(audio, 1318, 0.12, 0.14), 90);
}

// A low thud when the aircraft hits the ground hard.
export function crashThud(audio) {
  if (!audio.started || audio.muted) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.35);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.5, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.42);
}

// A rising three-note phrase for a good landing.
export function landingJingle(audio) {
  [523, 659, 784].forEach((f, i) => setTimeout(() => blip(audio, f, 0.16, 0.14), i * 130));
}

// One sine blip: frequency, seconds, peak gain.
function blip(audio, freq, dur, gain) {
  if (!audio.started || audio.muted) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}

// Mute or unmute everything at once.
export function setMuted(audio, muted) {
  audio.muted = muted;
  if (!audio.started) return;
  const t = audio.ctx.currentTime;
  audio.engineGain.gain.setTargetAtTime(0, t, 0.05);
  audio.windGain.gain.setTargetAtTime(0, t, 0.05);
}
