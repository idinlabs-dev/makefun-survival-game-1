// A small seeded random number generator (mulberry32): the same seed gives
// the same game, which is what makes the screenshot scenes repeatable. All
// randomness in the game flows through this function — Math.random is never
// used anywhere in the game code.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded integer in [0, n): the only way game code picks a random index. */
export function randomInt(random, n) {
  return Math.floor(random() * n);
}

/** Seeded float in [min, max). */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}
