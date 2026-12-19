// Thao tác đội hình trên một trận. Hàm thuần: không sửa match đầu vào, trả về { match, patch, error? }.
import { getFormation, DEFAULT_COLOR, OPPONENT_COLOR } from './formations.js';

/** @typedef {{ label:string, x:number, y:number, color:string, role:string,
 *   starter:string|null, subs:string[], marks:string|null }} Position */
/** @typedef {{ id?:string, title:string, date:string, field:5|7, formationId:string,
 *   attending:string[], positions:Record<string,Position>,
 *   opponent:{ enabled:boolean, color:string, formationId:string|null,
 *     markers:Record<string,{label:string,x:number,y:number}> } }} Match */
/** Patch: Record<fieldPath, value | {op:'union'|'remove', values:any[]} | {op:'delete'}> */
/** @typedef {{ match:Match, patch:Object, error?:string }} OpResult */

const clone = (o) => structuredClone(o);
const unchanged = (match) => ({ match, patch: {} });

function positionsFor(formationId, roleDefaults = {}) {
  const f = getFormation(formationId);
  if (!f) throw new Error(`Không có sơ đồ ${formationId}`);
  const out = {};
  for (const p of f.positions) {
    out[p.key] = {
      label: p.label, x: p.x, y: p.y, color: DEFAULT_COLOR,
      role: roleDefaults[formationId]?.[p.key] ?? p.role,
      starter: null, subs: [], marks: null,
    };
  }
  return out;
}

/** @returns {Match} */
export function createMatch({ title, date, field, formationId }, roleDefaults = {}) {
  return {
    title, date, field, formationId,
    locked: false,
    attending: [],
    positions: positionsFor(formationId, roleDefaults),
    opponent: { enabled: false, color: OPPONENT_COLOR, formationId: null, markers: {} },
  };
}

/** Trận mới chép từ trận trước: giữ mọi thứ trừ id, title, date, locked. @returns {Match} */
export function copyFromMatch(prev, { title, date }) {
  const { id, createdAt, updatedAt, locked, ...rest } = prev;
  return { ...clone(rest), title, date, locked: false };
}

/** Trận có date lớn nhất cùng loại sân. */
export function findPreviousMatch(matches, field) {
  return matches.filter(m => m.field === field).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0];
}

/** @returns {OpResult} */
export function applyFormation(match, formationId, roleDefaults = {}) {
  const m = clone(match);
  const fresh = positionsFor(formationId, roleDefaults);
  for (const [key, pos] of Object.entries(fresh)) {
    const old = match.positions[key];
    if (old) Object.assign(pos, { starter: old.starter, subs: [...old.subs], color: old.color, marks: old.marks });
  }
  m.formationId = formationId;
  m.positions = fresh;
  return { match: m, patch: { formationId, positions: m.positions } };
}

export function isStarterElsewhere(match, playerId, exceptKey) {
  return Object.entries(match.positions).some(([k, p]) => k !== exceptKey && p.starter === playerId);
}

export function placementCount(match, playerId) {
  return Object.values(match.positions).filter(p => p.starter === playerId || p.subs.includes(playerId)).length;
}

/** @returns {OpResult} */
export function assignPlayer(match, posKey, playerId) {
  const pos = match.positions[posKey];
  if (!pos || pos.starter === playerId || pos.subs.includes(playerId)) return unchanged(match);
  const m = clone(match);
  const p = m.positions[posKey];
  if (p.starter === null && !isStarterElsewhere(match, playerId, posKey)) {
    p.starter = playerId;
    return { match: m, patch: { [`positions.${posKey}.starter`]: playerId } };
  }
  p.subs.push(playerId);
  return { match: m, patch: { [`positions.${posKey}.subs`]: { op: 'union', values: [playerId] } } };
}

/** @returns {OpResult} */
export function removePlayer(match, posKey, playerId) {
  const pos = match.positions[posKey];
  if (!pos) return unchanged(match);
  const m = clone(match);
  const p = m.positions[posKey];
  if (p.subs.includes(playerId)) {
    p.subs = p.subs.filter(id => id !== playerId);
    return { match: m, patch: { [`positions.${posKey}.subs`]: { op: 'remove', values: [playerId] } } };
  }
  if (p.starter !== playerId) return unchanged(match);
  const next = p.subs.find(id => !isStarterElsewhere(match, id, posKey)) ?? null;
  p.starter = next;
  if (next !== null) p.subs = p.subs.filter(id => id !== next);
  return { match: m, patch: { [`positions.${posKey}.starter`]: p.starter, [`positions.${posKey}.subs`]: [...p.subs] } };
}

/** @returns {OpResult} */
export function movePlayer(match, fromKey, toKey, playerId) {
  if (fromKey === toKey) return unchanged(match);
  const a = removePlayer(match, fromKey, playerId);
  const b = assignPlayer(a.match, toKey, playerId);
  return { match: b.match, patch: { ...a.patch, ...b.patch } };
}

/** @returns {OpResult} */
export function makeStarter(match, posKey, playerId) {
  const pos = match.positions[posKey];
  if (!pos || pos.starter === playerId) return unchanged(match);
  if (isStarterElsewhere(match, playerId, posKey)) {
    return { match, patch: {}, error: 'Người này đang đá chính ở vị trí khác' };
  }
  const m = clone(match);
  const p = m.positions[posKey];
  const rest = p.subs.filter(id => id !== playerId);
  p.subs = p.starter !== null ? [p.starter, ...rest] : rest;
  p.starter = playerId;
  return { match: m, patch: { [`positions.${posKey}.starter`]: playerId, [`positions.${posKey}.subs`]: [...p.subs] } };
}

/** @returns {OpResult} */
export function setSubs(match, posKey, subs) {
  if (!match.positions[posKey]) return unchanged(match);
  const m = clone(match);
  m.positions[posKey].subs = [...subs];
  return { match: m, patch: { [`positions.${posKey}.subs`]: [...subs] } };
}

/** @returns {OpResult} */
export function setPositionProps(match, posKey, props) {
  if (!match.positions[posKey]) return unchanged(match);
  const m = clone(match);
  const patch = {};
  for (const k of ['label', 'role', 'color', 'x', 'y']) {
    if (props[k] === undefined) continue;
    m.positions[posKey][k] = props[k];
    patch[`positions.${posKey}.${k}`] = props[k];
  }
  return { match: m, patch };
}

/** @returns {OpResult} */
export function setAttending(match, playerId, attending) {
  const has = match.attending.includes(playerId);
  if (has === attending) return unchanged(match);
  const m = clone(match);
  m.attending = attending ? [...m.attending, playerId] : m.attending.filter(id => id !== playerId);
  return { match: m, patch: { attending: { op: attending ? 'union' : 'remove', values: [playerId] } } };
}

/** @returns {OpResult} */
export function setLocked(match, locked) {
  const val = !!locked;
  if (!!match.locked === val) return unchanged(match);
  const m = clone(match);
  m.locked = val;
  return { match: m, patch: { locked: val } };
}
