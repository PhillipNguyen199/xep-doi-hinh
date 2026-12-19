import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../js/lineup.js';
import {
  setOpponentEnabled, applyOpponentFormation, addOpponentMarker, updateOpponentMarker,
  removeOpponentMarker, setOpponentColor, setMark, toDisplayY, fromDisplayY,
} from '../js/opponent.js';

const m7 = () => createMatch({ title: 't', date: 'd', field: 7, formationId: '7-2-3-1' });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('setOpponentEnabled', () => {
  const r = setOpponentEnabled(m7(), true);
  assert.equal(r.match.opponent.enabled, true);
  assert.deepEqual(r.patch, { 'opponent.enabled': true });
});

test('applyOpponentFormation tạo marker lật ngược ở nửa trên', () => {
  const r = applyOpponentFormation(m7(), '7-2-3-1');
  const ms = r.match.opponent.markers;
  assert.deepEqual(Object.keys(ms), ['o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7']);
  close(ms.o1.y, 0.36 * (1 - 0.92));
  assert.equal(ms.o1.label, 'TM');
  assert.equal(r.match.opponent.formationId, '7-2-3-1');
  assert.deepEqual(r.patch, { 'opponent.formationId': '7-2-3-1', 'opponent.markers': ms });
});

test('applyOpponentFormation xoá marks cũ', () => {
  let m = applyOpponentFormation(m7(), '7-2-3-1').match;
  m = setMark(m, 'HVT', 'o7').match;
  const r = applyOpponentFormation(m, '7-3-2-1');
  assert.equal(r.match.positions.HVT.marks, null);
  assert.equal(r.patch['positions.HVT.marks'], null);
});

test('addOpponentMarker lấy id nhỏ nhất chưa dùng', () => {
  let m = addOpponentMarker(m7(), { label: 'Số 10', x: .5, y: .2 }).match;
  m = addOpponentMarker(m, { label: 'Cao', x: .3, y: .2 }).match;
  m = removeOpponentMarker(m, 'o1').match;
  const r = addOpponentMarker(m, { label: 'Nhanh', x: .1, y: .1 });
  assert.deepEqual(r.match.opponent.markers.o1, { label: 'Nhanh', x: .1, y: .1 });
  assert.deepEqual(r.patch, { 'opponent.markers.o1': { label: 'Nhanh', x: .1, y: .1 } });
});

test('updateOpponentMarker', () => {
  const m = addOpponentMarker(m7(), { label: 'A', x: .5, y: .2 }).match;
  const r = updateOpponentMarker(m, 'o1', { label: 'Số 9' });
  assert.equal(r.match.opponent.markers.o1.label, 'Số 9');
  assert.deepEqual(r.patch, { 'opponent.markers.o1.label': 'Số 9' });
});

test('removeOpponentMarker xoá marks trỏ tới nó (Review Focus 3)', () => {
  let m = addOpponentMarker(m7(), { label: 'Số 10', x: .5, y: .2 }).match;
  m = setMark(m, 'HVT', 'o1').match;
  m = setMark(m, 'HVP', 'o1').match;
  const r = removeOpponentMarker(m, 'o1');
  assert.equal(r.match.opponent.markers.o1, undefined);
  assert.equal(r.match.positions.HVT.marks, null);
  assert.equal(r.match.positions.HVP.marks, null);
  assert.deepEqual(r.patch, { 'opponent.markers.o1': { op: 'delete' }, 'positions.HVT.marks': null, 'positions.HVP.marks': null });
});

test('một đối thủ được 2 vị trí cùng kèm', () => {
  let m = addOpponentMarker(m7(), { label: 'Số 10', x: .5, y: .2 }).match;
  m = setMark(m, 'HVT', 'o1').match;
  const r = setMark(m, 'HVP', 'o1');
  assert.equal(r.match.positions.HVT.marks, 'o1');
  assert.equal(r.match.positions.HVP.marks, 'o1');
  assert.deepEqual(r.patch, { 'positions.HVP.marks': 'o1' });
});

test('setOpponentColor', () => {
  assert.deepEqual(setOpponentColor(m7(), '#378ADD').patch, { 'opponent.color': '#378ADD' });
});

test('toDisplayY / fromDisplayY', () => {
  assert.equal(toDisplayY(.3, false), .3);
  close(toDisplayY(.4, true), 0.38 + 0.54 * .4);
  close(toDisplayY(1, true), 0.92);
  close(toDisplayY(fromDisplayY(.8, true), true), .8);
  assert.equal(fromDisplayY(.2, true), 0);
  assert.equal(fromDisplayY(1.2, false), 1);
});
