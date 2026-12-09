// Deterministic procedural landscape texture generator. Self-contained for Web Workers.
export function landscapePixels(size = 512) {
  const data = new Uint8Array(size * size * 4), sat = x => Math.max(0, Math.min(1, x)), lerp = (a, b, t) => a + (b - a) * t, sm = t => {
    t = sat(t);
    return t * t * (3 - 2 * t);
  }, wrap = (x, p) => (x % p + p) % p;
  function hash(x, y, k = 0) {
    let n = Math.imul(x + 31, 374761393) ^ Math.imul(y + 71, 668265263) ^ Math.imul(k + 17, 1274126177);
    n = Math.imul(n ^ n >>> 13, 1274126177);
    return ((n ^ n >>> 16) >>> 0) / 4294967296;
  }
  function noise(x, y, p, k = 0) {
    let i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j);
    return lerp(lerp(hash(wrap(i, p), wrap(j, p), k), hash(wrap(i + 1, p), wrap(j, p), k), u), lerp(hash(wrap(i, p), wrap(j + 1, p), k), hash(wrap(i + 1, p), wrap(j + 1, p), k), u), v);
  }
  const relief = (u, v) => {
    let warp = noise(u * 8, v * 8, 8, 8) - .5, fold = noise((u + warp * .045) * 32, (v + warp * .025) * 32, 32, 9);
    return .44 * (1 - Math.abs(2 * fold - 1)) + .34 * noise(u * 12, v * 12, 12, 3) + .22 * noise(u * 96, v * 96, 96, 4);
  };
  const crowns = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) crowns.push({
    x: .12 + .76 * hash(x, y, 11),
    y: .12 + .76 * hash(x, y, 12),
    r: .24 + .22 * hash(x, y, 13),
    tone: .76 + .24 * hash(x, y, 14)
  });
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let u = x / size, v = y / size, a = noise(u * 8, v * 8, 8, 1), b = noise(u * 48, v * 48, 48, 2), fine = noise(u * 128, v * 128, 128, 5), h = relief(u, v), shade = sat(.5 + (h - relief(u + 1 / size, v + 1 / size)) * 7), cx = u * 32, cy = v * 32, ix = Math.floor(cx), iy = Math.floor(cy), canopy = .32 + .07 * b;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      let xx = ix + dx, yy = iy + dy, c = crowns[wrap(yy, 32) * 32 + wrap(xx, 32)], rx = (cx - xx - c.x) / c.r, ry = (cy - yy - c.y) / c.r, dist = Math.hypot(rx, ry);
      if (dist < 1.12) {
        let cover = 1 - sm((dist - .7) / .42), crown = (.47 + .32 * sat(1 - dist) + .16 * sat(.5 - rx * .4 - ry * .4)) * c.tone;
        canopy = Math.max(canopy, lerp(.28, crown, cover));
      }
    }
    let k = (y * size + x) * 4;
    data[k] = 255 * sat(.28 * a + .24 * b + .12 * fine + .36 * h);
    data[k + 1] = 255 * sat(canopy);
    data[k + 2] = 255 * sat(.32 * a + .25 * b + .12 * fine + .31 * h);
    data[k + 3] = 255 * shade;
  }
  return data;
}
