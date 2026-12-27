const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isCount = value => Number.isSafeInteger(value) && value >= 0;

/** Validates the published file; anything unexpected gives null so a fallback is used. */
export function parseContributions(json) {
  if (!json || !Array.isArray(json.days) || !json.days.length || !isCount(json.total) || !DATE.test(json.updated)) return null;
  const days = [];
  let sum = 0, previous = null;
  for (const entry of json.days) {
    if (!Array.isArray(entry)) return null;
    const [date, count, level] = entry;
    if (!DATE.test(date) || !isCount(count) || !isCount(level) || level > 4) return null;
    // The calendar needs every day, in order and without gaps.
    const time = Date.parse(`${date}T00:00:00Z`);
    if (Number.isNaN(time) || (previous !== null && time - previous !== 86400000)) return null;
    previous = time;
    days.push({ date, count, level });
    sum += count;
  }
  return sum === json.total ? { total: json.total, updated: json.updated, days } : null;
}

export function summarize({ total, days }) {
  let active = 0, streak = 0, run = 0, best = days[0];
  for (const day of days) {
    if (day.count > best.count) best = day;
    if (day.count) { active++; run++; streak = Math.max(streak, run); } else run = 0;
  }
  return { total, active, best, streak };
}

export function months({ days }) {
  const totals = new Map();
  for (const { date, count } of days) totals.set(date.slice(0, 7), (totals.get(date.slice(0, 7)) || 0) + count);
  return [...totals].map(([month, count]) => ({ month, count }));
}

/** Tries each address in order and returns the first valid file. The scene waits for it, so only the last one may be slow. */
export async function loadContributions(urls, get = fetch) {
  for (const [index, url] of urls.entries()) {
    try {
      const response = await get(url, { signal: AbortSignal.timeout(index < urls.length - 1 ? 1500 : 8000) });
      const data = response.ok && parseContributions(await response.json());
      if (data) return data;
    } catch { /* The next address is the fallback. */ }
  }
  return null;
}
