// Tính chỗ đặt tên + dự bị cho từng vị trí trong ảnh xuất sao cho không đè nhau. Hàm thuần.
// Toạ độ trả về là pixel trong khung sân (gốc ở góc trên trái của sân).

export const DIMS = {
  W: 984, H: 1328, R: 40, OPP_R: 30, OPP_LABEL_H: 40,
  NAME: 40, NAME_MIN: 26, NAME_LH: 48, SUB: 28, SUB_LH: 34,
  MAX_W: 360, MIN_SIDE_W: 130, GAP: 8, ROW_BAND: 130,
};

const rect = (x, y, w, h) => ({ x, y, w, h });
const overlap = (p, q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;

/** Thu gọn text cho vừa width bằng cách cắt và thêm "…". */
function ellipsize(text, width, size, bold, measure) {
  if (measure(text, size, bold) <= width) return text;
  let t = text;
  while (t.length > 1 && measure(`${t}…`, size, bold) > width) t = t.slice(0, -1);
  return `${t}…`;
}

/** Chia chữ theo từ cho vừa width (từ quá dài bị cắt). */
function wrap(text, width, size, measure) {
  const lines = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next, size, false) <= width) cur = next;
    else { if (cur) lines.push(cur); cur = ellipsize(w, width, size, false, measure); }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Nội dung khối chữ vừa khung rộng tối đa maxW, tối đa maxLines dòng dự bị. */
function buildBlock(p, maxW, maxLines, measure, d) {
  let size = d.NAME;
  while (size > d.NAME_MIN && measure(p.starter, size, true) > maxW) size -= 2;
  const name = ellipsize(p.starter, maxW, size, true, measure);
  let subs = [];
  if (p.subs.length && maxLines > 0) {
    subs = wrap(`dự bị: ${p.subs.join(', ')}`, maxW, d.SUB, measure);
    if (subs.length > maxLines) {
      subs = subs.slice(0, maxLines);
      subs[maxLines - 1] = ellipsize(`${subs[maxLines - 1]}…`, maxW, d.SUB, false, measure);
    }
  }
  const w = Math.max(measure(name, size, true), ...subs.map(s => measure(s, d.SUB, false)));
  const h = d.NAME_LH + subs.length * d.SUB_LH + 4;
  return { name, size, subs, w: Math.ceil(w), h };
}

/**
 * @param {{positions:{key,x,y,starter,subs:string[]}[], opponent:null|{markers:{x,y}[]}}} layout  (x,y theo tỉ lệ hiển thị)
 * @param {(text:string, size:number, bold:boolean)=>number} measure
 * @returns {{key, mode:'below'|'right'|'left', box:{x,y,w,h}, name:{text,size,x,y}, subs:{text,x,y}[], align:'center'|'left'|'right'}[]}
 */
export function placeLabels(layout, measure, d = DIMS) {
  const pts = layout.positions.map(p => ({ ...p, px: p.x * d.W, py: p.y * d.H }));
  const obstacles = [
    ...pts.map(p => ({ key: p.key, r: rect(p.px - d.R, p.py - d.R, 2 * d.R, 2 * d.R) })),
    ...(layout.opponent?.markers ?? []).map(mk => ({
      key: null, r: rect(mk.x * d.W - Math.max(d.OPP_R, 50), mk.y * d.H - d.OPP_R, 2 * Math.max(d.OPP_R, 50), 2 * d.OPP_R + d.OPP_LABEL_H),
    })),
  ];
  const placed = [];
  const fits = (key, box) => box.x >= 0 && box.y >= 0 && box.x + box.w <= d.W && box.y + box.h <= d.H
    && !obstacles.some(o => o.key !== key && overlap(box, o.r))
    && !placed.some(l => overlap(box, l.box));

  const order = [...pts].sort((a, b) => a.py - b.py || a.px - b.px);
  for (const p of order) {
    const neighbours = pts.filter(q => q !== p && Math.abs(q.py - p.py) < d.ROW_BAND);
    const half = Math.min(d.MAX_W / 2, p.px - 2, d.W - p.px - 2,
      ...neighbours.map(q => Math.abs(q.px - p.px) / 2 - d.GAP / 2));

    const below = (maxLines) => {
      const b = buildBlock(p, 2 * half, maxLines, measure, d);
      const box = rect(p.px - b.w / 2, p.py + d.R + 4, b.w, b.h);
      return { b, box, mode: 'below' };
    };
    const side = (dir, maxLines) => {
      const start = dir === 'right' ? p.px + d.R + 10 : p.px - d.R - 10;
      let avail = Math.min(d.MAX_W, dir === 'right' ? d.W - 2 - start : start - 2);
      const probeH = d.NAME_LH + maxLines * d.SUB_LH + 4;
      const band = rect(0, p.py - probeH / 2, d.W, probeH);
      for (const o of [...obstacles.filter(o => o.key !== p.key).map(o => o.r), ...placed.map(l => l.box)]) {
        if (!overlap(band, o)) continue;
        if (dir === 'right' && o.x >= start) avail = Math.min(avail, o.x - start - d.GAP);
        if (dir === 'left' && o.x + o.w <= start) avail = Math.min(avail, start - (o.x + o.w) - d.GAP);
      }
      if (avail < d.MIN_SIDE_W) return null;
      const b = buildBlock(p, avail, maxLines, measure, d);
      const box = rect(dir === 'right' ? start : start - b.w, p.py - b.h / 2, b.w, b.h);
      return { b, box, mode: dir };
    };
    const sides = p.x > 0.6 ? ['left', 'right'] : ['right', 'left'];
    const candidates = [() => below(2), () => below(1), ...sides.map(s => () => side(s, 2)), ...sides.map(s => () => side(s, 1)), () => below(0)];
    let chosen = null;
    for (const c of candidates) {
      const r = c();
      if (r && fits(p.key, r.box)) { chosen = r; break; }
    }
    chosen ??= below(0); // không chỗ nào vừa: chỉ còn tên dưới chấm

    const { b, box, mode } = chosen;
    const align = mode === 'below' ? 'center' : mode === 'right' ? 'left' : 'right';
    const tx = mode === 'below' ? box.x + box.w / 2 : mode === 'right' ? box.x : box.x + box.w;
    const nameY = box.y + d.NAME_LH - 10;
    placed.push({
      key: p.key, mode, box, align,
      name: { text: b.name, size: b.size, x: tx, y: nameY },
      subs: b.subs.map((text, i) => ({ text, x: tx, y: nameY + d.SUB_LH * (i + 1) })),
    });
  }
  return layout.positions.map(p => placed.find(l => l.key === p.key));
}
