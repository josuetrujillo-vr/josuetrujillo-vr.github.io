import test from 'node:test';
import assert from 'node:assert/strict';
import { parseContributions, summarize, months } from '../docs/assets/contributions.mjs';

const good = { updated: '2026-12-27', total: 9, days: [['2026-12-24', 0, 0], ['2026-12-25', 2, 1], ['2026-12-26', 6, 4], ['2026-12-27', 1, 1]] };

test('accepts the published format', () => {
  const data = parseContributions(good);
  assert.equal(data.total, 9);
  assert.deepEqual(data.days[1], { date: '2026-12-25', count: 2, level: 1 });
});
test('rejects malformed data', () => {
  for (const bad of [null, [], {}, { ...good, days: [] }, { ...good, total: '9' }, { ...good, total: 8 },
    { ...good, days: [['x', 1, 1]] }, { ...good, days: [['2026-12-25', -1, 1]] }, { ...good, days: [['2026-12-25', 1, 9]] },
    { ...good, days: [['2026-12-24', 3, 1], ['2026-12-26', 6, 4]] }, { ...good, days: [['2026-12-26', 3, 1], ['2026-12-26', 6, 4]] },
    { ...good, days: [['2026-13-45', 9, 1]] }]) {
    assert.equal(parseContributions(bad), null);
  }
});
test('summarizes activity', () => {
  assert.deepEqual(summarize(parseContributions(good)), { total: 9, active: 3, best: { date: '2026-12-26', count: 6, level: 4 }, streak: 3 });
});
test('groups totals by month', () => {
  const data = parseContributions({ updated: '2026-12-01', total: 5, days: [['2026-11-30', 2, 1], ['2026-12-01', 3, 2]] });
  assert.deepEqual(months(data), [{ month: '2026-11', count: 2 }, { month: '2026-12', count: 3 }]);
});
test('falls back to the next address when one fails or is malformed', async () => {
  const { loadContributions } = await import('../docs/assets/contributions.mjs');
  const get = async url => {
    if (url === 'down') throw new Error('offline');
    return { ok: url !== 'missing', json: async () => (url === 'good' ? good : { broken: true }) };
  };
  assert.equal((await loadContributions(['down', 'missing', 'broken', 'good'], get)).total, 9);
  assert.equal(await loadContributions(['down', 'broken'], get), null);
});
