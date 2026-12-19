import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getFormations, getFormation, POSITION_COLORS, DEFAULT_COLOR, OPPONENT_COLOR, FORMATIONS } from '../js/formations.js';

test('sân 5 có đúng 4 sơ đồ theo thứ tự', () => {
  assert.deepEqual(getFormations(5).map(f => f.name), ['1-2-1', '2-2', '2-1-1', '3-1']);
});

test('sân 7 có đúng 4 sơ đồ theo thứ tự', () => {
  assert.deepEqual(getFormations(7).map(f => f.name), ['2-3-1', '3-2-1', '2-1-2-1', '3-1-2']);
});

test('số vị trí đúng theo loại sân, đúng một TM, key không trùng, key === label', () => {
  for (const f of FORMATIONS) {
    assert.equal(f.positions.length, f.field, f.id);
    assert.equal(f.positions.filter(p => p.key === 'TM').length, 1, f.id);
    const keys = f.positions.map(p => p.key);
    assert.equal(new Set(keys).size, keys.length, f.id);
    for (const p of f.positions) assert.equal(p.key, p.label);
  }
});

test('toạ độ trong [0,1], role khác rỗng và ≤ 90 ký tự', () => {
  for (const f of FORMATIONS) for (const p of f.positions) {
    assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, `${f.id} ${p.key}`);
    assert.ok(p.role.trim().length > 0 && p.role.length <= 90, `${f.id} ${p.key}: ${p.role.length}`);
  }
});

test('getFormation theo id', () => {
  assert.equal(getFormation('5-1-2-1').name, '1-2-1');
  assert.equal(getFormation('7-2-1-2-1').positions.find(p => p.key === 'TVPN').y, 0.6);
  assert.equal(getFormation('khong-co'), undefined);
});

test('bảng màu và màu mặc định', () => {
  assert.deepEqual(POSITION_COLORS, ['#FFFFFF', '#FAC775', '#EF9F27', '#E24B4A', '#378ADD', '#7F77DD', '#ED93B1', '#2C2C2A']);
  assert.equal(DEFAULT_COLOR, '#FFFFFF');
  assert.equal(OPPONENT_COLOR, '#E24B4A');
});

import { textColorFor } from '../js/formations.js';
test('textColorFor: chữ trắng trên màu tối, chữ tối trên màu sáng', () => {
  for (const c of ['#2C2C2A', '#E24B4A', '#378ADD', '#7F77DD']) assert.equal(textColorFor(c), '#FFFFFF', c);
  for (const c of ['#FFFFFF', '#FAC775', '#EF9F27', '#ED93B1']) assert.equal(textColorFor(c), '#173404', c);
});
