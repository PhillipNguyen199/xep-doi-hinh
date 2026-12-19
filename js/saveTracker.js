// Đếm số lần lưu đang chờ theo từng trận, để lần lưu của trận cũ không chặn trận đang mở.
export function createSaveTracker() {
  const counts = new Map();
  return {
    /** Bắt đầu một lần lưu; trả về hàm done() → true nếu trận đó đã hết lần lưu đang chờ. */
    begin(matchId) {
      counts.set(matchId, (counts.get(matchId) ?? 0) + 1);
      let finished = false;
      return () => {
        if (!finished) {
          finished = true;
          const n = (counts.get(matchId) ?? 1) - 1;
          if (n <= 0) counts.delete(matchId); else counts.set(matchId, n);
        }
        return !counts.has(matchId);
      };
    },
    isPending(matchId) { return counts.has(matchId); },
  };
}
