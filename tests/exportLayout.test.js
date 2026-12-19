import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, assignPlayer, setAttending, copyFromMatch, findPreviousMatch } from '../js/lineup.js';
import { addOpponentMarker, setMark, setOpponentEnabled } from '../js/opponent.js';
import { computeExportLayout } from '../js/exportLayout.js';

const players = { a: { name: 'Hùng' }, b: { name: 'Nam' }, c: { name: 'Đạt' }, d: { name: 'Phúc' }, e: { name: 'Minh' } };

function build(ops) {
  let m = createMatch({ title: 'Thứ 4 24/12', date: '2026-12-24', field: 5, formationId: '5-1-2-1' });
  for (const op of ops) m = op(m).match;
  return m;
}
const attendAll = (ids) => ids.map(id => (m) => setAttending(m, id, true));

test('copyFromMatch giữ mọi thứ trừ id/title/date, là bản sao sâu', () => {
  const prev = { ...build([...attendAll(['a']), m => assignPlayer(m, 'TM', 'a'), m => setOpponentEnabled(m, true)]), id: 'x1' };
  const c = copyFromMatch(prev, { title: 'Mới', date: '2026-12-31' });
  assert.equal(c.id, undefined);
  assert.equal(c.title, 'Mới');
  assert.equal(c.date, '2026-12-31');
  assert.deepEqual(c.attending, ['a']);
  assert.equal(c.opponent.enabled, true);
  c.positions.TM.starter = 'zz';
  assert.equal(prev.positions.TM.starter, 'a');
});

test('findPreviousMatch lấy trận mới nhất cùng loại sân', () => {
  const ms = [
    { id: '1', field: 5, date: '2026-12-10' },
    { id: '2', field: 7, date: '2026-12-20' },
    { id: '3', field: 5, date: '2026-12-17' },
  ];
  assert.equal(findPreviousMatch(ms, 5).id, '3');
  assert.equal(findPreviousMatch(ms, 7).id, '2');
  assert.equal(findPreviousMatch([], 5), undefined);
});

test('tiêu đề ảnh', () => {
  const l = computeExportLayout(build([]), players, '1-2-1');
  assert.equal(l.title, 'Sân 5 · Thứ 4 24/12 · 1-2-1');
  assert.equal(l.opponent, null);
  assert.deepEqual(l.markLines, []);
});

test('đá chính vắng → dự bị có đi lên thay, không còn trong subs (Review Focus 1)', () => {
  const m = build([...attendAll(['c', 'd']), m => assignPlayer(m, 'CT', 'a'), m => assignPlayer(m, 'CT', 'c'), m => assignPlayer(m, 'CT', 'd')]);
  const ct = computeExportLayout(m, players, '1-2-1').positions.find(p => p.key === 'CT');
  assert.equal(ct.starter, 'Đạt');
  assert.deepEqual(ct.subs, ['Phúc']);
});

test('tất cả vắng → "—"', () => {
  const m = build([m => assignPlayer(m, 'CT', 'a')]);
  const l = computeExportLayout(m, players, '1-2-1');
  assert.equal(l.positions.find(p => p.key === 'CT').starter, '—');
  assert.equal(l.positions.find(p => p.key === 'HV').starter, '—');
});

test('id không tồn tại bị bỏ qua (Review Focus 4)', () => {
  const m = build([...attendAll(['ghost', 'b']), m => assignPlayer(m, 'HV', 'ghost'), m => assignPlayer(m, 'HV', 'b')]);
  const hv = computeExportLayout(m, players, '1-2-1').positions.find(p => p.key === 'HV');
  assert.equal(hv.starter, 'Nam');
  assert.deepEqual(hv.subs, []);
});

test('roleLine có kèm người, đường kèm theo toạ độ hiển thị', () => {
  const m = build([...attendAll(['b']), m => assignPlayer(m, 'HV', 'b'), m => setOpponentEnabled(m, true),
    m => addOpponentMarker(m, { label: 'Số 10', x: .5, y: .2 }), m => setMark(m, 'HV', 'o1'), m => setMark(m, 'CT', 'o9')]);
  const l = computeExportLayout(m, players, '1-2-1');
  const hvLine = l.roleLines.find(s => s.startsWith('HV · Nam: '));
  assert.ok(hvLine.endsWith(' → kèm Số 10'), hvLine);
  assert.ok(!l.roleLines.find(s => s.startsWith('CT')).includes('kèm'));
  assert.deepEqual(l.opponent.markers, [{ id: 'o1', label: 'Số 10', x: .5, y: .2 }]);
  assert.equal(l.markLines.length, 1);
  assert.deepEqual(l.markLines[0], { from: { x: .5, y: 0.38 + 0.54 * .68 }, to: { x: .5, y: .2 } });
  assert.equal(l.positions.find(p => p.key === 'HV').y, 0.38 + 0.54 * .68);
});

test('thứ tự từ trên xuống, cùng hàng thì trái sang phải', () => {
  const l = computeExportLayout(build([]), players, '1-2-1');
  assert.deepEqual(l.positions.map(p => p.key), ['TĐ', 'CT', 'CP', 'HV', 'TM']);
  assert.ok(l.roleLines[0].startsWith('TĐ · —: '));
});

test('đá chính vắng: không đưa người đang đá chính chỗ khác lên thay (Final M3)', () => {
  const m = build([...attendAll(['b', 'c']), m => assignPlayer(m, 'HV', 'b'), m => assignPlayer(m, 'CT', 'a'),
    m => assignPlayer(m, 'CT', 'b'), m => assignPlayer(m, 'CT', 'c')]);
  const ct = computeExportLayout(m, players, '1-2-1').positions.find(p => p.key === 'CT');
  assert.equal(ct.starter, 'Đạt');
  assert.deepEqual(ct.subs, ['Nam']);
});
