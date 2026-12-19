import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalStore } from '../js/store-local.js';

function memStorage() {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
}

test('store-local: tạo trận, nhận cập nhật qua subscribe, lưu bền qua storage', async () => {
  const storage = memStorage();
  const s = createLocalStore(storage);
  const id = await s.createMatchDoc({ title: 'a', date: '2026-12-24', field: 5, positions: { CT: { subs: [] } }, attending: [] });
  const seen = [];
  const off = s.subscribeMatch(id, m => seen.push(m));
  await s.updateMatch(id, { 'positions.CT.subs': { op: 'union', values: ['p1'] } });
  off();
  assert.deepEqual(seen.at(-1).positions.CT.subs, ['p1']);
  assert.equal(seen.at(-1).id, id);
  const s2 = createLocalStore(storage);
  let again;
  s2.subscribeMatch(id, m => { again = m; });
  assert.deepEqual(again.positions.CT.subs, ['p1']);
});

test('store-local: cầu thủ và mô tả mặc định', async () => {
  const s = createLocalStore(memStorage());
  const id = await s.savePlayer({ name: 'Long', active: true });
  await s.savePlayer({ id, name: 'Long 9' });
  let list;
  s.subscribePlayers(p => { list = p; });
  assert.deepEqual(list, [{ id, name: 'Long 9', active: true }]);
  await s.saveRoleDefault('5-1-2-1', 'HV', 'X');
  assert.deepEqual(await s.getRoleDefaults(), { '5-1-2-1': { HV: 'X' } });
});
