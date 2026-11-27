// Merapi Ridge Run — tuning constants.
// One place for every number the flight model, the world and the HUD agree on,
// so a tweak here moves the whole game together.

export const VIEW = {
  width: 1280,
  height: 720,
  // The cockpit panel occupies the bottom of the screen; the sky window sits above it.
  panelTop: 566,
};

export const PLANE = {
  // Pixels per metre, used to turn physics (m, m/s) into screen space.
  scale: 2.4,
  // Throttle 0..1; the engine answers at every speed (criterion 3).
  accel: 26,
  drag: 0.28,
  maxSpeed: 92,
  minSpeed: 14,
  // Pitch in radians per second at full stick.
  pitchRate: 1.15,
  maxPitch: 0.62,
  // Lift grows with speed and with pitch; below this the wing stops flying.
  stallSpeed: 20,
  gravity: 9.8,
  fuelBurn: 0.55,
  boostBurn: 1.6,
  boostAccel: 34,
};

export const WORLD = {
  // One leg is this long in metres; the runway waits at the far end.
  legLength: 12000,
  // Terrain is sampled every 40 m; ridges rise and fall between these heights.
  sampleStep: 40,
  groundMin: 60,
  groundMax: 420,
  ringEvery: 900,
  ringRadius: 34,
  // A ring also tops the tank up a little, so a sortie is a chain of decisions.
  ringFuel: 8,
  ringScore: 100,
  landingScore: 500,
  perfectBonus: 250,
};

export const SCORE = {
  ring: 100,
  landing: 500,
  perfectLanding: 250,
  // Smooth touchdown: vertical speed under this (m/s) counts as perfect.
  perfectSink: 3.5,
  // Touching down faster than this (m/s) is a crash, not a landing.
  crashSink: 9,
};

export const KEYS = {
  climb: ['ArrowUp', 'KeyW'],
  descend: ['ArrowDown', 'KeyS'],
  throttleUp: ['ArrowRight', 'KeyD'],
  throttleDown: ['ArrowLeft', 'KeyA'],
  boost: ['Space'],
  pause: ['KeyP', 'Escape'],
  restart: ['KeyR'],
  mute: ['KeyM'],
  start: ['Enter'],
};

export const PALETTE = {
  skyTop: '#2f6fb2',
  skyMid: '#7fb2e0',
  skyLow: '#cfe8f5',
  sun: '#ffd76a',
  sunGlow: 'rgba(255, 215, 106, 0.35)',
  cloud: 'rgba(255, 255, 255, 0.92)',
  cloudShade: 'rgba(210, 228, 244, 0.9)',
  ridgeFar: '#7d9bb8',
  ridgeMid: '#5d7f57',
  ridgeNear: '#3f6b3a',
  field: '#7fae5a',
  terrace: '#5d8f46',
  river: '#4f9ec4',
  rock: '#8a7f72',
  runway: '#3a3f46',
  runwayLine: '#f2f2e8',
  ring: '#ffc93c',
  ringGlow: 'rgba(255, 201, 60, 0.45)',
  planeBody: '#e8533f',
  planeWing: '#c93a2c',
  planeGlass: '#bfe6f2',
  planeTrim: '#f6f1e3',
  panel: '#1c2430',
  panelEdge: '#39465a',
  gaugeFace: '#101820',
  gaugeRing: '#d8dee8',
  gaugeGreen: '#58d68d',
  gaugeAmber: '#f5b041',
  gaugeRed: '#e74c3c',
  text: '#f2f5f8',
  textDim: '#9fb0c3',
  horizonSky: '#4f9be0',
  horizonGround: '#7a5a34',
};
