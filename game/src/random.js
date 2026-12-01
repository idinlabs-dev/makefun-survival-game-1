// Seeded randomness for LUMENBARK.
//
// One tiny generator (mulberry32) does all of it: node placement, wisp
// spawn points, the drift of the fog. The seed comes from the URL
// (?seed=) so a screenshot run is the same world every time, and a
// normal playthrough just picks a seed of its own.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small helper object so the world code reads like plain language.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // A float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // A whole number in [min, max] (both ends included).
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    // One item out of a list.
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    // True with the given probability.
    chance(p) {
      return next() < p;
    },
  };
}
