// A tiny seeded random number generator (mulberry32) so the vale is the same
// every time the game loads with the same seed — the same trees, the same pond,
// the same berry bushes — which keeps screenshots reproducible.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from a rng.
export function intBetween(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element of an array from a rng.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A value that wobbles smoothly: the sum of two sines, handy for firelight,
// water shimmer and drifting fog without any per-frame random calls.
export function wobble(t, a, b) {
  return Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.7) * 0.4;
}
