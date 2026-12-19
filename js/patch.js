// Patch = { 'a.b.c': value | {op:'union'|'remove', values} | {op:'delete'} }

const isOp = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && typeof v.op === 'string';

/** Patch → object dùng cho Firestore updateDoc. adapter = { arrayUnion, arrayRemove, deleteField } */
export function toFirestoreUpdate(patch, { arrayUnion, arrayRemove, deleteField }) {
  const out = {};
  for (const [path, v] of Object.entries(patch)) {
    if (!isOp(v)) out[path] = v;
    else if (v.op === 'union') out[path] = arrayUnion(...v.values);
    else if (v.op === 'remove') out[path] = arrayRemove(...v.values);
    else if (v.op === 'delete') out[path] = deleteField();
    else throw new Error(`Op không hợp lệ: ${v.op}`);
  }
  return out;
}

/** Áp patch lên bản sao của obj (dùng cho bản lưu local). */
export function applyPatchLocal(obj, patch) {
  const out = structuredClone(obj);
  for (const [path, v] of Object.entries(patch)) {
    const keys = path.split('.');
    const last = keys.pop();
    let node = out;
    for (const k of keys) {
      if (node[k] === null || typeof node[k] !== 'object') node[k] = {};
      node = node[k];
    }
    if (!isOp(v)) node[last] = structuredClone(v);
    else if (v.op === 'delete') delete node[last];
    else {
      const arr = Array.isArray(node[last]) ? node[last] : [];
      node[last] = v.op === 'union'
        ? [...arr, ...v.values.filter((x, i) => !arr.includes(x) && v.values.indexOf(x) === i)]
        : arr.filter(x => !v.values.includes(x));
    }
  }
  return out;
}
