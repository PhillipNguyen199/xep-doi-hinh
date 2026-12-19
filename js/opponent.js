// Đội hình đối thủ và kèm người. Marker đối thủ lưu theo toạ độ hiển thị (nửa sân trên).
import { getFormation } from './formations.js';

const clone = (o) => structuredClone(o);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Khi bật đối thủ: đội mình chiếm dải 0.38–0.92 (cần chỗ cho tên + dự bị), đối thủ chiếm 0–0.36 (chỉ chấm + nhãn ngắn).
export const OUR_TOP = 0.38;
export const OUR_SPAN = 0.54;
export const OPP_SPAN = 0.36;

/** Toạ độ y của đội mình → toạ độ hiển thị. */
export function toDisplayY(y, opponentEnabled) {
  return opponentEnabled ? OUR_TOP + OUR_SPAN * y : y;
}

export function fromDisplayY(dy, opponentEnabled) {
  return clamp01(opponentEnabled ? (dy - OUR_TOP) / OUR_SPAN : dy);
}

/** Đặt marks = null cho mọi vị trí thoả điều kiện; trả về các mục patch tương ứng. */
function clearMarks(m, predicate) {
  const patch = {};
  for (const [k, p] of Object.entries(m.positions)) {
    if (p.marks !== null && predicate(p.marks)) {
      p.marks = null;
      patch[`positions.${k}.marks`] = null;
    }
  }
  return patch;
}

export function setOpponentEnabled(match, enabled) {
  const m = clone(match);
  m.opponent.enabled = enabled;
  return { match: m, patch: { 'opponent.enabled': enabled } };
}

export function applyOpponentFormation(match, formationId) {
  const f = getFormation(formationId);
  if (!f) return { match, patch: {} };
  const m = clone(match);
  const markers = {};
  f.positions.forEach((p, i) => { markers[`o${i + 1}`] = { label: p.label, x: p.x, y: OPP_SPAN * (1 - p.y) }; });
  m.opponent.formationId = formationId;
  m.opponent.markers = markers;
  const cleared = clearMarks(m, () => true);
  return { match: m, patch: { 'opponent.formationId': formationId, 'opponent.markers': markers, ...cleared } };
}

export function addOpponentMarker(match, { label, x, y }) {
  const m = clone(match);
  let n = 1;
  while (m.opponent.markers[`o${n}`]) n++;
  const id = `o${n}`;
  m.opponent.markers[id] = { label, x, y };
  return { match: m, patch: { [`opponent.markers.${id}`]: { label, x, y } } };
}

export function updateOpponentMarker(match, id, props) {
  if (!match.opponent.markers[id]) return { match, patch: {} };
  const m = clone(match);
  const patch = {};
  for (const k of ['label', 'x', 'y']) {
    if (props[k] === undefined) continue;
    m.opponent.markers[id][k] = props[k];
    patch[`opponent.markers.${id}.${k}`] = props[k];
  }
  return { match: m, patch };
}

export function removeOpponentMarker(match, id) {
  if (!match.opponent.markers[id]) return { match, patch: {} };
  const m = clone(match);
  delete m.opponent.markers[id];
  const cleared = clearMarks(m, (t) => t === id);
  return { match: m, patch: { [`opponent.markers.${id}`]: { op: 'delete' }, ...cleared } };
}

export function setOpponentColor(match, color) {
  const m = clone(match);
  m.opponent.color = color;
  return { match: m, patch: { 'opponent.color': color } };
}

export function setMark(match, posKey, oppId) {
  if (!match.positions[posKey]) return { match, patch: {} };
  const m = clone(match);
  m.positions[posKey].marks = oppId;
  return { match: m, patch: { [`positions.${posKey}.marks`]: oppId } };
}
