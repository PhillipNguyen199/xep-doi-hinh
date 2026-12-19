// Tính nội dung ảnh xuất (mẫu A) từ một trận. Hàm thuần, không phụ thuộc DOM.
import { toDisplayY } from './opponent.js';

/** @returns {{ title:string, positions:{key,label,color,x,y,starter:string,subs:string[]}[],
 *   opponent:null|{color:string, markers:{id,label,x,y}[]}, markLines:{from:{x,y},to:{x,y}}[], roleLines:string[] }} */
export function computeExportLayout(match, playersById, formationName) {
  const opp = match.opponent;
  const oppOn = !!opp?.enabled;
  const present = (id) => id !== null && match.attending.includes(id) && playersById[id] !== undefined;
  const name = (id) => playersById[id].name;

  const entries = Object.entries(match.positions)
    .map(([key, p]) => ({ key, p, dy: toDisplayY(p.y, oppOn) }))
    .sort((a, b) => a.dy - b.dy || a.p.x - b.p.x);

  const positions = [];
  const roleLines = [];
  const markLines = [];
  for (const { key, p, dy } of entries) {
    const ids = [p.starter, ...p.subs].filter(present);
    const startsElsewhere = (id) => Object.entries(match.positions).some(([k, q]) => k !== key && q.starter === id && present(id));
    const starterId = present(p.starter) ? p.starter : ids.find(id => !startsElsewhere(id));
    const starter = starterId !== undefined ? name(starterId) : '—';
    const subs = ids.filter(id => id !== starterId).map(name);
    positions.push({ key, label: p.label, color: p.color, x: p.x, y: dy, starter, subs });

    const marker = oppOn && p.marks ? opp.markers[p.marks] : undefined;
    if (marker) markLines.push({ from: { x: p.x, y: dy }, to: { x: marker.x, y: marker.y } });
    roleLines.push(`${p.label} · ${starter}: ${p.role}` + (marker ? ` → kèm ${marker.label}` : ''));
  }

  return {
    title: `Sân ${match.field} · ${match.title} · ${formationName}`,
    positions,
    opponent: oppOn
      ? { color: opp.color, markers: Object.entries(opp.markers).map(([id, mk]) => ({ id, label: mk.label, x: mk.x, y: mk.y })) }
      : null,
    markLines,
    roleLines,
  };
}
