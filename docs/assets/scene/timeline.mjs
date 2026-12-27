const clamp = value => Math.max(0, Math.min(1, value));
export const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

/** Which stage the scroll position is on, or how far it is between two of them. */
export function locate(scrollY, stages, longest = Infinity) {
  if (!stages.length || !Number.isFinite(scrollY)) return null;
  for (let i = 0; i < stages.length; i++) {
    const { name, start, end } = stages[i], next = stages[i + 1];
    if (scrollY <= end || !next) return { from: name, to: name, mix: 0 };
    if (scrollY >= next.start) continue;
    const begin = Math.max(end, next.start - (next.reach ?? longest));
    if (scrollY <= begin) return { from: name, to: name, mix: 0 };
    return { from: name, to: next.name, mix: (scrollY - begin) / (next.start - begin) };
  }
}

/** 1 while the model is assembled, 0 while its filaments are travelling. */
export function reveal(name, { from, to, mix }) {
  if (name === from && name === to) return 1;
  if (name === from) return smooth(1 - mix / .4);
  if (name === to) return smooth((mix - .6) / .4);
  return 0;
}

/** Progress of a stage from entering the screen to leaving it. */
export function localProgress(scrollY, { start, end }, viewportHeight) {
  return clamp((scrollY - start + viewportHeight / 2) / (end - start + viewportHeight));
}
