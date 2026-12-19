// Bản lưu trong trình duyệt (localStorage), cùng giao diện với store-firebase.
import { applyPatchLocal } from './patch.js';

const KEY = 'xdh-data';

/**
 * @typedef {{ isLocal:boolean, onAuth(cb):void, signIn():Promise<void>, signOut():Promise<void>,
 *   subscribePlayers(cb, onError?):()=>void, savePlayer(p):Promise<string>,
 *   subscribeMatches(cb, onError?):()=>void, subscribeMatch(id, cb, onError?):()=>void,
 *   createMatchDoc(match):Promise<string>, updateMatch(id, patch):Promise<void>, deleteMatch(id):Promise<void>,
 *   getRoleDefaults():Promise<Object>, saveRoleDefault(formationId, posKey, role):Promise<void> }} Store
 */

const newId = () => (globalThis.crypto?.randomUUID?.() ?? String(Date.now() + Math.random())).replace(/-/g, '').slice(0, 20);
const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);

/** @returns {Store} */
export function createLocalStore(storage) {
  let data;
  try { data = JSON.parse(storage.getItem(KEY)) ?? null; } catch { data = null; }
  data ??= { players: {}, matches: {}, roleDefaults: {} };
  const listeners = new Set();

  const persist = () => {
    storage.setItem(KEY, JSON.stringify(data));
    for (const l of listeners) l();
  };
  const watch = (fn) => { fn(); listeners.add(fn); return () => listeners.delete(fn); };
  const copy = (o) => structuredClone(o);

  return {
    isLocal: true,
    onAuth(cb) { cb({ email: 'local' }); },
    async signIn() {},
    async signOut() {},
    subscribePlayers(cb) {
      return watch(() => cb(Object.entries(data.players).map(([id, p]) => ({ id, ...copy(p) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi'))));
    },
    async savePlayer({ id, ...p }) {
      const pid = id ?? newId();
      data.players[pid] = { ...data.players[pid], ...p };
      persist();
      return pid;
    },
    subscribeMatches(cb) {
      return watch(() => cb(Object.entries(data.matches).map(([id, m]) => ({ id, ...copy(m) })).sort(byDateDesc)));
    },
    subscribeMatch(id, cb) {
      return watch(() => cb(data.matches[id] ? { id, ...copy(data.matches[id]) } : null));
    },
    async createMatchDoc({ id, ...match }) {
      const mid = newId();
      data.matches[mid] = copy(match);
      persist();
      return mid;
    },
    async updateMatch(id, patch) {
      if (!data.matches[id] || Object.keys(patch).length === 0) return;
      data.matches[id] = applyPatchLocal(data.matches[id], patch);
      persist();
    },
    async deleteMatch(id) {
      delete data.matches[id];
      persist();
    },
    async getRoleDefaults() { return copy(data.roleDefaults); },
    async saveRoleDefault(formationId, posKey, role) {
      (data.roleDefaults[formationId] ??= {})[posKey] = role;
      persist();
    },
  };
}
