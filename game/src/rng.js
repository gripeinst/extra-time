// Seeded deterministic noise for the crowd, the turf texture and staged shots.
// mulberry32 keeps the same numbers on every load, so the pitch paints identically
// in the browser and in the screenshots.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// A soft blob used by the crowd and turf texture: two or three discs that read as
// a painted dot rather than a flat circle.
export function speckle(ctx, rng, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + r * 0.7, y - r * 0.4, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
