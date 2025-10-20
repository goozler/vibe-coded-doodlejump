import type { Float, Vec2 } from "./types";

/** Clamp value to [min, max]. */
export function clamp(v: Float, min: Float, max: Float): Float {
  return v < min ? min : v > max ? max : v;
}

/** Linear interpolation between a and b by t in [0,1]. */
export function lerp(a: Float, b: Float, t: Float): Float {
  return a + (b - a) * t;
}

/** 2D vector factory. */
export function vec2(x = 0, y = 0): Vec2 {
  return { x, y };
}

/** Deterministic RNG (Mulberry32). */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns an integer in [min, max] inclusive. */
export function randInt(rng: () => number, min: number, max: number): number {
  const a = Math.floor(min);
  const b = Math.floor(max);
  return a + Math.floor(rng() * (b - a + 1));
}

/** Returns a float in [min, max). */
export function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

/** Returns -1 or +1 with equal probability. */
export function randSign(rng: () => number): number {
  return rng() < 0.5 ? -1 : 1;
}

/** Axis-aligned bounding box test. Rects defined by x,y,w,h (x,y is left-bottom in world coordinates). */
export function aabbOverlap(
  ax: Float,
  ay: Float,
  aw: Float,
  ah: Float,
  bx: Float,
  by: Float,
  bw: Float,
  bh: Float
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
