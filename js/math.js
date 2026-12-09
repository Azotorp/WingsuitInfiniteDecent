// Pure scalar and vector helpers shared by the simulation and worker source.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}, TAU = Math.PI * 2;

export const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, k) => a.map(v => v * k), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), cross = (a, b) => [ a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0] ], norm = a => mul(a, 1 / (Math.hypot(...a) || 1));
