// Chọn nơi lưu: Firebase khi đã cấu hình, ngược lại lưu trong trình duyệt.
import { firebaseConfig, TEAM_ID } from './config.js';

/** @returns {Promise<import('./store-local.js').Store>} */
export async function getStore() {
  if (!firebaseConfig.apiKey) {
    const { createLocalStore } = await import('./store-local.js');
    return createLocalStore(globalThis.localStorage);
  }
  const { createFirebaseStore } = await import('./store-firebase.js');
  return createFirebaseStore(firebaseConfig, TEAM_ID);
}
