import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSaveTracker } from '../js/saveTracker.js';

test('lần lưu của trận cũ không làm trận mới bị coi là đang lưu (Final I1)', () => {
  const t = createSaveTracker();
  const doneA = t.begin('A');
  assert.equal(t.isPending('A'), true);
  assert.equal(t.isPending('B'), false);
  doneA();
  assert.equal(t.isPending('A'), false);
});

test('nhiều lần lưu cùng trận: chỉ hết pending khi xong hết, done gọi 2 lần không làm âm', () => {
  const t = createSaveTracker();
  const d1 = t.begin('A'); const d2 = t.begin('A');
  assert.equal(d1(), false);
  assert.equal(t.isPending('A'), true);
  assert.equal(d2(), true);
  d2();
  assert.equal(t.isPending('A'), false);
  t.begin('A');
  assert.equal(t.isPending('A'), true);
});
