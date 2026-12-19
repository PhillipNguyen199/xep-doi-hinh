import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createMatch, copyFromMatch, applyFormation, assignPlayer, removePlayer, movePlayer, makeStarter,
  setSubs, setPositionProps, setAttending, setLocked, placementCount, isStarterElsewhere,
} from '../js/lineup.js';

const base = () => createMatch({ title: 'Thứ 4', date: '2026-12-24', field: 5, formationId: '5-1-2-1' });

function chain(match, ...ops) {
  for (const op of ops) match = op(match).match;
  return match;
}

test('createMatch dựng vị trí từ sơ đồ với giá trị mặc định', () => {
  const m = base();
  assert.deepEqual(Object.keys(m.positions).sort(), ['CP', 'CT', 'HV', 'TM', 'TĐ'].sort());
  assert.deepEqual(m.positions.CT, { label: 'CT', x: .2, y: .47, color: '#FFFFFF', role: m.positions.CT.role, starter: null, subs: [], marks: null });
  assert.ok(m.positions.CT.role.length > 0);
  assert.deepEqual(m.attending, []);
  assert.deepEqual(m.opponent, { enabled: false, color: '#E24B4A', formationId: null, markers: {} });
  assert.equal(m.field, 5);
});

test('createMatch dùng roleDefaults khi có', () => {
  const m = createMatch({ title: 'a', date: 'd', field: 5, formationId: '5-1-2-1' }, { '5-1-2-1': { HV: 'Đứng yên' } });
  assert.equal(m.positions.HV.role, 'Đứng yên');
});

test('assignPlayer: vị trí trống → đá chính', () => {
  const r = assignPlayer(base(), 'CT', 'p1');
  assert.equal(r.match.positions.CT.starter, 'p1');
  assert.deepEqual(r.patch, { 'positions.CT.starter': 'p1' });
});

test('assignPlayer: vị trí đã có đá chính → dự bị (union)', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'p1'));
  const r = assignPlayer(m, 'CT', 'p2');
  assert.deepEqual(r.match.positions.CT.subs, ['p2']);
  assert.deepEqual(r.patch, { 'positions.CT.subs': { op: 'union', values: ['p2'] } });
});

test('assignPlayer: đã có trong vị trí → không đổi, patch rỗng', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'p1'), x => assignPlayer(x, 'CT', 'p2'));
  assert.deepEqual(assignPlayer(m, 'CT', 'p1').patch, {});
  assert.deepEqual(assignPlayer(m, 'CT', 'p2').patch, {});
});

test('assignPlayer: đang đá chính chỗ khác → vào vị trí trống làm dự bị, đếm 2 chỗ', () => {
  const m = chain(base(), x => assignPlayer(x, 'HV', 'p1'));
  const r = assignPlayer(m, 'CT', 'p1');
  assert.equal(r.match.positions.CT.starter, null);
  assert.deepEqual(r.match.positions.CT.subs, ['p1']);
  assert.equal(placementCount(r.match, 'p1'), 2);
});

test('một người dự bị ở 2 vị trí → placementCount 2', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'a'), x => assignPlayer(x, 'CP', 'b'),
    x => assignPlayer(x, 'CT', 'p6'), x => assignPlayer(x, 'CP', 'p6'));
  assert.equal(placementCount(m, 'p6'), 2);
  assert.equal(placementCount(m, 'zzz'), 0);
});

test('assignPlayer không sửa match đầu vào', () => {
  const m = base();
  assignPlayer(m, 'CT', 'p1');
  assert.equal(m.positions.CT.starter, null);
});

test('removePlayer: dự bị → remove', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'p1'), x => assignPlayer(x, 'CT', 'p2'));
  const r = removePlayer(m, 'CT', 'p2');
  assert.deepEqual(r.match.positions.CT.subs, []);
  assert.deepEqual(r.patch, { 'positions.CT.subs': { op: 'remove', values: ['p2'] } });
});

test('removePlayer: đá chính → dự bị đầu tiên không đá chính chỗ khác lên thay', () => {
  const m = chain(base(), x => assignPlayer(x, 'HV', 'p2'), x => assignPlayer(x, 'CT', 'p1'),
    x => assignPlayer(x, 'CT', 'p2'), x => assignPlayer(x, 'CT', 'p3'));
  const r = removePlayer(m, 'CT', 'p1');
  assert.equal(r.match.positions.CT.starter, 'p3');
  assert.deepEqual(r.match.positions.CT.subs, ['p2']);
  assert.deepEqual(r.patch, { 'positions.CT.starter': 'p3', 'positions.CT.subs': ['p2'] });
});

test('removePlayer: đá chính, không ai thay được → null', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'p1'));
  const r = removePlayer(m, 'CT', 'p1');
  assert.equal(r.match.positions.CT.starter, null);
  assert.equal(placementCount(r.match, 'p1'), 0);
});

test('movePlayer chuyển chỗ và gộp patch', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'p1'));
  const r = movePlayer(m, 'CT', 'HV', 'p1');
  assert.equal(r.match.positions.CT.starter, null);
  assert.equal(r.match.positions.HV.starter, 'p1');
  assert.deepEqual(r.patch, { 'positions.CT.starter': null, 'positions.CT.subs': [], 'positions.HV.starter': 'p1' });
});

test('makeStarter: đổi dự bị lên đá chính, người cũ lên đầu subs', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'p1'), x => assignPlayer(x, 'CT', 'p2'), x => assignPlayer(x, 'CT', 'p3'));
  const r = makeStarter(m, 'CT', 'p3');
  assert.equal(r.match.positions.CT.starter, 'p3');
  assert.deepEqual(r.match.positions.CT.subs, ['p1', 'p2']);
  assert.equal(r.error, undefined);
});

test('makeStarter: đang đá chính chỗ khác → lỗi, không đổi', () => {
  const m = chain(base(), x => assignPlayer(x, 'HV', 'p1'), x => assignPlayer(x, 'CT', 'p2'), x => assignPlayer(x, 'CT', 'p1'));
  const r = makeStarter(m, 'CT', 'p1');
  assert.equal(r.error, 'Người này đang đá chính ở vị trí khác');
  assert.deepEqual(r.patch, {});
  assert.equal(r.match, m);
  assert.ok(isStarterElsewhere(m, 'p1', 'CT'));
  assert.ok(!isStarterElsewhere(m, 'p1', 'HV'));
});

test('setSubs và setPositionProps', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'a'), x => assignPlayer(x, 'CT', 'b'), x => assignPlayer(x, 'CT', 'c'));
  const r = setSubs(m, 'CT', ['c', 'b']);
  assert.deepEqual(r.patch, { 'positions.CT.subs': ['c', 'b'] });
  const r2 = setPositionProps(r.match, 'CT', { color: '#378ADD', x: .3 });
  assert.equal(r2.match.positions.CT.color, '#378ADD');
  assert.deepEqual(r2.patch, { 'positions.CT.color': '#378ADD', 'positions.CT.x': .3 });
});

test('setAttending: union/remove, không xoá khỏi vị trí', () => {
  const m = chain(base(), x => assignPlayer(x, 'CT', 'p1'));
  const r = setAttending(m, 'p1', true);
  assert.deepEqual(r.match.attending, ['p1']);
  assert.deepEqual(r.patch, { attending: { op: 'union', values: ['p1'] } });
  const r2 = setAttending(r.match, 'p1', false);
  assert.deepEqual(r2.match.attending, []);
  assert.deepEqual(r2.patch, { attending: { op: 'remove', values: ['p1'] } });
  assert.equal(r2.match.positions.CT.starter, 'p1');
});

test('applyFormation 1-2-1 → 2-1-1 giữ người ở TM, TĐ; người ở CT mất chỗ', () => {
  const m = chain(base(), x => assignPlayer(x, 'TM', 'g'), x => assignPlayer(x, 'TĐ', 's'),
    x => assignPlayer(x, 'CT', 'w'), x => setPositionProps(x, 'TM', { color: '#FAC775' }));
  const r = applyFormation(m, '5-2-1-1');
  assert.equal(r.match.formationId, '5-2-1-1');
  assert.equal(r.match.positions.TM.starter, 'g');
  assert.equal(r.match.positions.TM.color, '#FAC775');
  assert.equal(r.match.positions.TĐ.starter, 's');
  assert.equal(r.match.positions.TĐ.y, .18);
  assert.equal(placementCount(r.match, 'w'), 0);
  assert.deepEqual(Object.keys(r.patch).sort(), ['formationId', 'positions']);
  assert.equal(r.patch.positions, r.match.positions);
});

test('setLocked và copyFromMatch luôn mở khóa trận mới', () => {
  const m = base();
  assert.equal(m.locked, false);
  const r1 = setLocked(m, true);
  assert.equal(r1.match.locked, true);
  assert.deepEqual(r1.patch, { locked: true });
  assert.deepEqual(setLocked(r1.match, true).patch, {});
  const copied = copyFromMatch(r1.match, { title: 'Tuần sau', date: '2026-12-31' });
  assert.equal(copied.locked, false);
  const r2 = setLocked(r1.match, false);
  assert.equal(r2.match.locked, false);
  assert.deepEqual(r2.patch, { locked: false });
});
