import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toFirestoreUpdate, applyPatchLocal } from '../js/patch.js';

const adapter = {
  arrayUnion: (...v) => ({ u: v }),
  arrayRemove: (...v) => ({ r: v }),
  deleteField: () => 'DEL',
};

test('toFirestoreUpdate chuyển từng loại op', () => {
  const out = toFirestoreUpdate({
    'positions.CT.starter': 'p1',
    'positions.CT.subs': { op: 'union', values: ['a', 'b'] },
    attending: { op: 'remove', values: ['c'] },
    'opponent.markers.o1': { op: 'delete' },
    'opponent.markers.o2': { label: 'X', x: 1, y: 0 },
    'positions.HV.subs': ['z'],
  }, adapter);
  assert.deepEqual(out, {
    'positions.CT.starter': 'p1',
    'positions.CT.subs': { u: ['a', 'b'] },
    attending: { r: ['c'] },
    'opponent.markers.o1': 'DEL',
    'opponent.markers.o2': { label: 'X', x: 1, y: 0 },
    'positions.HV.subs': ['z'],
  });
});

test('applyPatchLocal: gán lồng, union không trùng, remove, delete, không sửa đầu vào', () => {
  const src = { positions: { CT: { starter: null, subs: ['a'] } }, attending: ['a', 'b'], opponent: { markers: { o1: { label: 'X' } } } };
  const out = applyPatchLocal(src, {
    'positions.CT.starter': 'p1',
    'positions.CT.subs': { op: 'union', values: ['a', 'c'] },
    attending: { op: 'remove', values: ['a'] },
    'opponent.markers.o1': { op: 'delete' },
    'opponent.markers.o2.label': 'Y',
  });
  assert.deepEqual(out, {
    positions: { CT: { starter: 'p1', subs: ['a', 'c'] } },
    attending: ['b'],
    opponent: { markers: { o2: { label: 'Y' } } },
  });
  assert.equal(src.positions.CT.starter, null);
  assert.deepEqual(src.attending, ['a', 'b']);
});

test('applyPatchLocal: union vào trường chưa có', () => {
  assert.deepEqual(applyPatchLocal({}, { list: { op: 'union', values: ['x'] } }), { list: ['x'] });
});
