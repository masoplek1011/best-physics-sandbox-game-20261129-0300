// Rivet Runners — deterministic seeded random numbers (mulberry32).
// The same seed always deals the same wobble, dust and sparks, so a
// screenshot staged from a seed is the same frame every time.

/** Build a random-number generator from a 32-bit integer seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return {
    /** Next float in [0, 1). */
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Next float in [min, max). */
    range(min, max) {
      return min + (max - min) * this.next();
    },
    /** Next integer in [min, max]. */
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    /** Pick one entry of an array. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
