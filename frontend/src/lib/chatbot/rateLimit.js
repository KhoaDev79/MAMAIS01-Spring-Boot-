/**
 * Giới hạn số tin nhắn mỗi người (theo IP) để chống spam và tiết kiệm quota AI.
 *
 * Lưu trong bộ nhớ của server: đủ cho 1 server. Khi chạy nhiều server
 * (scale ngang) nên chuyển sang Redis hoặc dịch vụ tương tự.
 */
const LIMITS = [
  { windowMs: 60 * 1000, max: 10, message: 'Bạn đang nhắn hơi nhanh, vui lòng đợi 1 phút rồi thử lại nhé!' },
  { windowMs: 24 * 60 * 60 * 1000, max: 150, message: 'Bạn đã dùng hết lượt chat hôm nay. Vui lòng liên hệ shop qua hotline/Messenger nhé!' },
];

const hits = new Map(); // key -> mảng timestamp
const longestWindow = Math.max(...LIMITS.map((l) => l.windowMs));
let lastCleanup = Date.now();

export function getClientKey(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';
}

/** Trả về null nếu được phép, hoặc thông báo lỗi nếu vượt giới hạn. */
export function checkRateLimit(key) {
  const now = Date.now();

  // Dọn dẹp định kỳ để Map không phình to
  if (now - lastCleanup > 10 * 60 * 1000) {
    for (const [k, times] of hits) {
      if (!times.length || now - times[times.length - 1] > longestWindow) hits.delete(k);
    }
    lastCleanup = now;
  }

  const times = (hits.get(key) || []).filter((t) => now - t < longestWindow);
  for (const limit of LIMITS) {
    const count = times.filter((t) => now - t < limit.windowMs).length;
    if (count >= limit.max) {
      hits.set(key, times);
      return limit.message;
    }
  }
  times.push(now);
  hits.set(key, times);
  return null;
}
