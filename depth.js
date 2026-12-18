// Relative hand size, not a metric distance. Use palm bones so closing
// the thumb and index finger alone does not change the reference scale.
export function palmScale(points, width, height) {
  const spans = [];
  for (const [a, b] of [
    [0, 5],
    [0, 9],
    [0, 13],
    [0, 17],
    [5, 17],
  ]) {
    const p = points[a],
      q = points[b];
    if (!p || !q) return null;
    const size = Math.hypot(
      (p.x - q.x) * width,
      (p.y - q.y) * height,
      ((p.z ?? 0) - (q.z ?? 0)) * width,
    );
    if (!Number.isFinite(size) || size < width * 0.025) return null;
    spans.push(size);
  }
  return spans.sort((a, b) => a - b)[2];
}
export const depthLimit = 3;
export function depthDrag(z) {
  let base,
    previous,
    filtered = 0;
  const start = z;
  return (scale, now) => {
    if (!scale) return z;
    if (!base) {
      base = scale;
      previous = now;
      return z;
    }
    const dt = Math.max(0, Math.min(80, now - previous));
    previous = now;
    const change = Math.log(scale / base);
    // Dead band and time-based smoothing absorb small landmark fluctuations.
    const shift = Math.sign(change) * Math.max(0, Math.abs(change) - 0.045) * 9;
    const target = Math.max(-depthLimit, Math.min(depthLimit, start + shift));
    filtered += (target - start - filtered) * (1 - Math.exp(-dt / 85));
    z += Math.max(-0.012 * dt, Math.min(0.012 * dt, start + filtered - z));
    return z;
  };
}
