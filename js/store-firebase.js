// Lưu trên Firebase: đăng nhập Email/Mật khẩu + Firestore (teams/{TEAM_ID}/...).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut as fbSignOut,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, collection, doc, onSnapshot, addDoc, setDoc, updateDoc, deleteDoc, getDocs,
  arrayUnion, arrayRemove, deleteField, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { toFirestoreUpdate } from './patch.js';

const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const strip = ({ createdAt, updatedAt, ...rest }) => rest;

/** @returns {import('./store-local.js').Store} */
export function createFirebaseStore(config, teamId) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const col = (name) => collection(db, 'teams', teamId, name);

  return {
    isLocal: false,
    onAuth(cb) { onAuthStateChanged(auth, cb); },
    async signIn(email, password) { await signInWithEmailAndPassword(auth, email, password); },
    async signOut() { await fbSignOut(auth); },
    subscribePlayers(cb, onError) {
      return onSnapshot(col('players'), (snap) => {
        cb(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name, 'vi')));
      }, onError);
    },
    async savePlayer({ id, ...p }) {
      if (id) { await setDoc(doc(col('players'), id), p, { merge: true }); return id; }
      return (await addDoc(col('players'), p)).id;
    },
    subscribeMatches(cb, onError) {
      return onSnapshot(col('matches'), (snap) => {
        cb(snap.docs.map(d => ({ id: d.id, ...strip(d.data()) })).sort(byDateDesc));
      }, onError);
    },
    subscribeMatch(id, cb, onError) {
      return onSnapshot(doc(col('matches'), id), (d) => cb(d.exists() ? { id: d.id, ...strip(d.data()) } : null), onError);
    },
    async createMatchDoc({ id, ...match }) {
      const ref = await addDoc(col('matches'), { ...match, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      return ref.id;
    },
    async updateMatch(id, patch) {
      if (Object.keys(patch).length === 0) return;
      await updateDoc(doc(col('matches'), id), {
        ...toFirestoreUpdate(patch, { arrayUnion, arrayRemove, deleteField }),
        updatedAt: serverTimestamp(),
      });
    },
    async deleteMatch(id) { await deleteDoc(doc(col('matches'), id)); },
    async getRoleDefaults() {
      const snap = await getDocs(col('formationDefaults'));
      const out = {};
      snap.forEach(d => { out[d.id] = d.data().roles ?? {}; });
      return out;
    },
    async saveRoleDefault(formationId, posKey, role) {
      await setDoc(doc(col('formationDefaults'), formationId), { roles: { [posKey]: role } }, { merge: true });
    },
  };
}
