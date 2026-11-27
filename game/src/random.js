// Merapi Ridge Run — deterministic random numbers.
// Every leg of the game is built from one seed, so the same seed always grows
// the same ridge, the same rings and the same clouds. That is what makes a
// staged screenshot reproducible and a sortie fair to replay.

// mulberry32: a small, fast seeded PRNG with a clean period for game use.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A value in [min, max) from a rng.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// A whole number in [min, max] from a rng.
export function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one entry of an array.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// 1D value noise: smooth, repeatable hills from a seed. Used for the ridge line
// and for the cloud drift so the terrain never looks tiled.
export function makeNoise(seed) {
  const rng = makeRng(seed);
  const table = new Float64Array(256);
  for (let i = 0; i < 256; i++) table[i] = rng();
  const fade = (t) => t * t * (3 - 2 * t);
  return function noise(x) {
    const xi = Math.floor(x);
    const xf = x - xi;
    const a = table[((xi % 256) + 256) % 256];
    const b = table[(((xi + 1) % 256) + 256) % 256];
    return a + (b - a) * fade(xf);
  };
}

// Combine two octaves of value noise into a 0..1 hill curve.
export function hillNoise(seed, x) {
  const low = makeNoise(seed);
  const high = makeNoise(seed + 101);
  return low(x * 0.5) * 0.72 + high(x * 1.7) * 0.28;
}
