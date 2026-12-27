/** Seeded generator: the same page always draws the same shapes. */
export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(cumulative, value) {
  let low = 0, high = cumulative.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (cumulative[middle] < value) low = middle + 1; else high = middle;
  }
  return low;
}

/** Short pieces of the given edges (x,y,z pairs), spread by edge length. */
export function sampleSegments(segments, count, rng, maxLength) {
  const out = new Float32Array(count * 6), edges = segments.length / 6;
  if (!edges) return out;
  const cumulative = new Float64Array(edges);
  let total = 0;
  for (let i = 0; i < edges; i++) {
    const o = i * 6;
    total += Math.hypot(segments[o + 3] - segments[o], segments[o + 4] - segments[o + 1], segments[o + 5] - segments[o + 2]);
    cumulative[i] = total;
  }
  if (!total) return out;
  for (let i = 0; i < count; i++) {
    const edge = pick(cumulative, rng() * total), o = edge * 6;
    const length = cumulative[edge] - (edge ? cumulative[edge - 1] : 0);
    const span = Math.min(1, maxLength * (.35 + .65 * rng()) / length), start = rng() * (1 - span);
    for (let axis = 0; axis < 3; axis++) {
      const a = segments[o + axis], delta = segments[o + 3 + axis] - a;
      out[i * 6 + axis] = a + delta * start;
      out[i * 6 + 3 + axis] = a + delta * (start + span);
    }
  }
  return out;
}

/** Filaments on the bright pixels of the portrait, in a square from -1 to 1. */
export function samplePortrait({ width, height, data }, count, rng) {
  const out = new Float32Array(count * 6), cumulative = new Float64Array(width * height);
  let total = 0;
  for (let i = 0; i < cumulative.length; i++) {
    const light = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 765;
    total += light < .12 ? 0 : light;
    cumulative[i] = total;
  }
  if (!total) return out;
  for (let i = 0; i < count; i++) {
    const pixel = pick(cumulative, rng() * total || Number.MIN_VALUE), row = Math.floor(pixel / width);
    const x = (pixel % width + rng()) / width * 2 - 1, y = 1 - (row + rng()) / height * 2;
    const angle = rng() * Math.PI * 2, length = .02 + .05 * rng();
    // A shallow dome gives the flat drawing some depth when it turns.
    const z = .35 * Math.max(0, 1 - x * x - y * y * .6);
    out.set([x, y, z, x + Math.cos(angle) * length, y + Math.sin(angle) * length, z], i * 6);
  }
  return out;
}
