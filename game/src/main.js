// Merapi Ridge Run — the game loop and the state machine.
// States: menu -> playing -> paused | crashed | complete -> (next leg | menu).
// The loop is fixed-step physics with a clamped frame delta, so the flight
// model behaves the same on a fast machine and a slow one.

import { VIEW, KEYS, SCORE } from './config.js';
import { buildWorld, nextRing, ringsLeft, legName, groundAt } from './world.js';
import { newPlane, stepPlane, headingDeg, altitudeAgl, speedKmh, isCrashed, isLanded, ringHit, ringPoints } from './plane.js';
import { newInput, bindInput, readControls, wasPressed, consumePresses } from './input.js';
import { newAudio, ensureAudio, updateAudio, ringChime, crashThud, landingJingle, setMuted } from './audio.js';
import { drawFrame, makeCamera } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'merapi-ridge-run-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode or no storage: the score still shows this session.
  }
}

// One game object: everything the renderer needs, in one place.
export function newGame(canvas) {
  const seed = 20261127;
  const world = buildWorld(seed);
  const startY = groundAt(world.ground, 120) + 2;
  return {
    canvas,
    ctx: canvas.getContext('2d'),
    state: 'menu',
    seed,
    leg: 1,
    world,
    legName: legName(seed),
    plane: newPlane(startY),
    input: newInput(),
    audio: newAudio(),
    score: 0,
    combo: 0,
    best: loadBest(),
    nextRing: nextRing(world, 0),
    ringsAhead: ringsLeft(world),
    heading: 90,
    altAgl: 0,
    speedKmh: 0,
    crashReason: '',
    perfect: false,
    flash: 0,
    time: 0,
    last: 0,
    started: false,
  };
}

function startLeg(game, seed) {
  game.seed = seed;
  game.world = buildWorld(seed);
  game.legName = legName(seed);
  game.plane = newPlane(groundAt(game.world.ground, 120) + 2);
  game.score = 0;
  game.combo = 0;
  game.nextRing = nextRing(game.world, 0);
  game.ringsAhead = ringsLeft(game.world);
  game.crashReason = '';
  game.perfect = false;
  game.flash = 0;
}

function startPlaying(game) {
  ensureAudio(game.audio);
  game.state = 'playing';
  game.started = true;
}

function crash(game, reason) {
  game.state = 'crashed';
  game.crashReason = reason;
  crashThud(game.audio);
  if (game.score > game.best) {
    game.best = game.score;
    saveBest(game.best);
  }
}

function completeLeg(game, perfect) {
  game.state = 'complete';
  game.perfect = perfect;
  game.score += SCORE.landing + (perfect ? SCORE.perfectLanding : 0);
  landingJingle(game.audio);
  if (game.score > game.best) {
    game.best = game.score;
    saveBest(game.best);
  }
}

// One tick of play: read the controls, step the physics, score the rings,
// and decide whether the sortie ends in a landing or a wreck.
function tickPlaying(game, dt) {
  const input = game.input;
  const plane = game.plane;
  // Mouse steering needs the plane's current screen height, which moves
  // with altitude — ask the same camera the renderer uses.
  const planeScreenY = makeCamera(plane, game.world).planeY;
  const ctl = readControls(input, planeScreenY);
  const event = stepPlane(plane, ctl, game.world, dt);
  if (event === 'stall') game.flash = 0.4;

  // Ring threading: score, combo, a little fuel, a chime and a flash.
  const ring = game.nextRing;
  if (ring && ringHit(plane, ring)) {
    ring.passed = true;
    game.combo += 1;
    game.score += ringPoints(game.combo);
    plane.fuel = Math.min(100, plane.fuel + 8);
    ringChime(game.audio);
    game.flash = 0.5;
    game.nextRing = nextRing(game.world, plane.x);
    game.ringsAhead = ringsLeft(game.world);
  }

  // A missed ring breaks the combo.
  if (ring && plane.x > ring.x + 60 && !ring.passed) {
    game.combo = 0;
    game.nextRing = nextRing(game.world, plane.x);
    game.ringsAhead = ringsLeft(game.world);
  }

  // Readouts for the panel.
  game.heading = headingDeg(plane);
  game.altAgl = altitudeAgl(plane, game.world);
  game.speedKmh = speedKmh(plane);

  // Endings.
  if (isCrashed(plane)) {
    const reason = plane.fuel <= 0 && game.altAgl < 5
      ? 'Out of fuel, short of the runway.'
      : plane.stalled
        ? 'Stalled into the ridge — keep the speed up.'
        : 'Into the terrain. The ridge always wins a straight line.';
    crash(game, reason);
    return;
  }
  if (isLanded(plane, game.world)) {
    const sink = Math.abs(Math.sin(plane.pitch) * plane.speed);
    completeLeg(game, sink <= SCORE.perfectSink);
  }
}

function tick(game, now) {
  const dt = Math.min(0.05, Math.max(0, (now - game.last) / 1000 || 0.016));
  game.last = now;
  game.time = now;
  game.flash = Math.max(0, game.flash - dt * 1.4);
  const input = game.input;

  if (wasPressed(input, KEYS.mute)) setMuted(game.audio, !game.audio.muted);

  if (game.state === 'menu') {
    if (wasPressed(input, KEYS.start)) startPlaying(game);
  } else if (game.state === 'playing') {
    if (wasPressed(input, KEYS.pause)) {
      game.state = 'paused';
    } else {
      tickPlaying(game, dt);
    }
  } else if (game.state === 'paused') {
    if (wasPressed(input, KEYS.pause) || wasPressed(input, KEYS.start)) game.state = 'playing';
    if (wasPressed(input, KEYS.restart)) {
      startLeg(game, game.seed);
      startPlaying(game);
    }
  } else if (game.state === 'crashed') {
    if (wasPressed(input, KEYS.restart)) {
      startLeg(game, game.seed);
      startPlaying(game);
    } else if (wasPressed(input, KEYS.start)) {
      startLeg(game, game.seed);
      game.state = 'menu';
    }
  } else if (game.state === 'complete') {
    if (wasPressed(input, KEYS.start)) {
      game.leg += 1;
      startLeg(game, game.seed + game.leg * 131);
      startPlaying(game);
    } else if (wasPressed(input, KEYS.restart)) {
      startLeg(game, game.seed);
      startPlaying(game);
    }
  }

  updateAudio(game.audio, game.plane);
  consumePresses(input);
}

// Boot: size the canvas, bind input, stage a screenshot if asked, and run.
export function boot(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const game = newGame(canvas);
  bindInput(game.input, window, canvas);
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) stageShot(game, shot);
  game.last = performance.now();
  const frame = (now) => {
    tick(game, now);
    drawFrame(game.ctx, game, now);
    window.__shotReady = game.state !== 'menu' || shot === 'menu';
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return game;
}

// The page entry point: the canvas is #game in index.html.
if (typeof document !== 'undefined') {
  const canvas = document.getElementById('game');
  if (canvas) boot(canvas);
}
