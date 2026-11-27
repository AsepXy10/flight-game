// Merapi Ridge Run — the world: one seeded leg of terrain.
// A leg is a ridge line sampled every WORLD.sampleStep metres, with a river
// valley, terraced fields, a village or two, gold target rings strung along
// the route, and a runway waiting at the far end. Everything here is pure
// data built from the seed, so the renderer only ever draws what this file
// describes — and a test can build a leg without a browser.

import { WORLD } from './config.js';
import { makeRng, range, intRange, pick, hillNoise } from './random.js';

// Build a whole leg. Returns plain data: no canvas, no DOM.
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const samples = Math.ceil(WORLD.legLength / WORLD.sampleStep) + 1;
  const ground = new Float64Array(samples);

  // The ridge: a slow swell with a volcanic cone near the middle of the leg,
  // a deep river valley about two thirds along, and small bumps everywhere.
  const coneAt = Math.floor(samples * 0.52);
  const coneWidth = Math.floor(samples * 0.16);
  const valleyAt = Math.floor(samples * 0.74);
  const valleyWidth = Math.floor(samples * 0.09);
  for (let i = 0; i < samples; i++) {
    const x = i / (samples - 1);
    const base = 0.42 + 0.30 * hillNoise(seed, x * 6);
    let h = WORLD.groundMin + (WORLD.groundMax - WORLD.groundMin) * base;
    const dc = (i - coneAt) / coneWidth;
    h += 190 * Math.max(0, 1 - dc * dc);
    const dv = (i - valleyAt) / valleyWidth;
    h -= 150 * Math.max(0, 1 - dv * dv);
    // The departure strip is flat ground, so every sortie starts rolling
    // on a level runway instead of a hillside, with a long gentle rise
    // after it so a fresh takeoff never meets a wall of terrain.
    const dist = i * WORLD.sampleStep;
    if (dist < 900) {
      h = 120;
    } else if (dist < 1800) {
      const t = (dist - 900) / 900;
      h = 120 * (1 - t) + h * t;
    }
    // The runway strip is flat ground, carved at the very end of the leg,
    // with a clear, level approach: the terrain blends down over the 2.7 km
    // before the strip, so a straight-in final never meets a hillside.
    const runwayStart = WORLD.legLength - 3600;
    if (dist > runwayStart) {
      const t = Math.min(1, (dist - runwayStart) / 2700);
      h = h * (1 - t) + 120 * t;
    }
    ground[i] = Math.max(40, h);
  }

  // Target rings: one every ringEvery metres, hung above the ridge so the
  // pilot has to work the throttle and the pitch to thread them.
  const rings = [];
  for (let d = 700; d < WORLD.legLength - 1100; d += WORLD.ringEvery) {
    const gy = groundAt(ground, d);
    rings.push({
      x: d,
      y: gy + range(rng, 130, 260),
      r: WORLD.ringRadius,
      passed: false,
    });
  }

  // Terraced fields: flat steps cut into the gentler slopes.
  const terraces = [];
  for (let i = 4; i < samples - 12; i += intRange(rng, 9, 16)) {
    const slope = Math.abs(ground[i + 2] - ground[i - 2]);
    if (slope < 26) {
      terraces.push({ x0: i * WORLD.sampleStep, x1: (i + intRange(rng, 4, 8)) * WORLD.sampleStep, y: ground[i] });
    }
  }

  // Villages: a few houses clustered on flat ground, with smoke that drifts.
  const villages = [];
  for (let i = 0; i < 3; i++) {
    const at = Math.floor(samples * (0.22 + i * 0.22));
    const houses = [];
    for (let k = 0; k < intRange(rng, 3, 6); k++) {
      houses.push({ dx: (k - 2) * 46 + range(rng, -12, 12), w: range(rng, 26, 40), h: range(rng, 18, 28) });
    }
    villages.push({ x: at * WORLD.sampleStep, y: ground[at], houses });
  }

  // Clouds: slow drifters high above the ridge, placed by the same seed.
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    clouds.push({
      x: range(rng, 0, WORLD.legLength),
      y: range(rng, 520, 780),
      s: range(rng, 0.7, 1.6),
      drift: range(rng, 2, 6),
    });
  }

  // The river: a blue ribbon through the valley floor.
  const river = { x0: (valleyAt - valleyWidth) * WORLD.sampleStep, x1: (valleyAt + valleyWidth) * WORLD.sampleStep };

  return {
    seed,
    ground,
    samples,
    rings,
    terraces,
    villages,
    clouds,
    river,
    runway: { x0: WORLD.legLength - 900, x1: WORLD.legLength, y: 120 },
  };
}

// Ground height (metres) at a distance along the leg, linearly interpolated.
export function groundAt(ground, dist) {
  const i = dist / WORLD.sampleStep;
  const lo = Math.max(0, Math.min(ground.length - 2, Math.floor(i)));
  const f = Math.min(1, Math.max(0, i - lo));
  return ground[lo] * (1 - f) + ground[lo + 1] * f;
}

// The next ring the pilot has not passed yet, or null when the leg is done.
export function nextRing(world, x) {
  for (const ring of world.rings) {
    if (!ring.passed && ring.x > x - 10) return ring;
  }
  return null;
}

// How many rings are still ahead.
export function ringsLeft(world) {
  let n = 0;
  for (const ring of world.rings) if (!ring.passed) n++;
  return n;
}

// A short, human name for the leg, drawn from the seed so each sortie feels
// like a named route, not a random number.
export function legName(seed) {
  const rng = makeRng(seed * 7 + 3);
  const first = pick(rng, ['Merapi', 'Sumbing', 'Sindoro', 'Lawu', 'Slamet', 'Dieng']);
  const second = pick(rng, ['Ridge', 'Valley', 'Pass', 'Terrace', 'River', 'Dawn']);
  return `${first} ${second} Run`;
}
