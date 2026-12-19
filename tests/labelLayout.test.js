import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMATIONS } from '../js/formations.js';
import { createMatch, assignPlayer, setAttending } from '../js/lineup.js';
import { setOpponentEnabled, applyOpponentFormation } from '../js/opponent.js';
import { computeExportLayout } from '../js/exportLayout.js';
import { placeLabels, DIMS } from '../js/labelLayout.js';

// Ước lượng độ rộng chữ (hơi rộng hơn thực tế để test khắt khe)
const measure = (text, size, bold) => text.length * size * (bold ? 0.62 : 0.54);

const players = {
  s: { name: 'Nguyễn Văn Phúc' }, a: { name: 'Trần Văn An' }, b: { name: 'Lê Hoàng Bảo' },
};
const rect = (x, y, w, h) => ({ x, y, w, h });
const overlap = (p, q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;

function scenario(formation, opp) {
  let m = createMatch({ title: 't', date: 'd', field: formation.field, formationId: formation.id });
  for (const id of ['s', 'a', 'b']) m = setAttending(m, id, true).match;
  for (const k of Object.keys(m.positions)) {
    m = { ...m, positions: { ...m.positions, [k]: { ...m.positions[k], starter: 's', subs: ['a', 'b'] } } };
  }
  if (opp) { m = setOpponentEnabled(m, true).match; m = applyOpponentFormation(m, formation.id).match; }
  return computeExportLayout(m, players, formation.name);
}

for (const f of FORMATIONS) {
  for (const opp of [false, true]) {
    test(`nhãn không đè nhau, không đè chấm, nằm trong sân: ${f.id} ${opp ? 'có' : 'không'} đối thủ (Final I2)`, () => {
      const layout = scenario(f, opp);
      const labels = placeLabels(layout, measure);
      const { W, H, R, OPP_R } = DIMS;
      assert.equal(labels.length, layout.positions.length);
      const dots = layout.positions.map(p => ({ key: p.key, r: rect(p.x * W - R, p.y * H - R, 2 * R, 2 * R) }));
      const oppDots = (layout.opponent?.markers ?? []).map(mk => rect(mk.x * W - OPP_R, mk.y * H - OPP_R, 2 * OPP_R, 2 * OPP_R + 40));
      for (const l of labels) {
        const b = l.box;
        assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H, `${l.key} ra ngoài sân ${JSON.stringify(b)}`);
        assert.ok(l.name.text.length > 0);
        for (const d of dots) if (d.key !== l.key) assert.ok(!overlap(b, d.r), `${l.key} đè chấm ${d.key}`);
        for (const o of oppDots) assert.ok(!overlap(b, o), `${l.key} đè đối thủ`);
        for (const o of labels) if (o !== l) assert.ok(!overlap(b, o.box), `${l.key} đè nhãn ${o.key}`);
        assert.ok(measure(l.name.text, l.name.size, true) <= b.w + 0.5, `${l.key} tên rộng hơn khung`);
        for (const s of l.subs) assert.ok(measure(s.text, DIMS.SUB, false) <= b.w + 0.5, `${l.key} dự bị rộng hơn khung`);
      }
    });
  }
}

test('tên ngắn giữ cỡ 40, có dòng dự bị', () => {
  const layout = { positions: [{ key: 'TĐ', label: 'TĐ', color: '#fff', x: .5, y: .2, starter: 'Long', subs: ['Huy'] }], opponent: null, markLines: [], roleLines: [], title: '' };
  const [l] = placeLabels(layout, measure);
  assert.equal(l.mode, 'below');
  assert.equal(l.name.size, 40);
  assert.deepEqual(l.subs.map(s => s.text), ['dự bị: Huy']);
});
