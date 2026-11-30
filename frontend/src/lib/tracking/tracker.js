"use client";

/**
 * User tracking phía giao diện.
 *
 * Cơ chế:
 *  1. Định danh: anonymousId (lưu lâu dài trong localStorage) + sessionId (hết hạn sau 30 phút không hoạt động).
 *     Khách đã đăng nhập: backend tự lấy userId từ JWT, không lấy từ dữ liệu trình duyệt gửi lên.
 *  2. Thu thập: gọi track('tên_sự_kiện', { thuộc tính }) ở các component.
 *  3. Gửi: gom thành lô (tối đa 10 sự kiện hoặc sau 3 giây). Khi khách rời trang dùng navigator.sendBeacon
 *     để không mất dữ liệu.
 *  4. Lưu và phân tích ở backend: POST /api/events → MongoDB → trang Admin / Analytics.
 *
 * Quyền riêng tư: CHỈ hoạt động khi khách bấm "Đồng ý" ở banner. Không thu thập nội dung tin nhắn,
 * thông tin giao hàng, mật khẩu, thanh toán.
 */
import useAuthStore from '@/store/useAuthStore';

const ENDPOINT = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api'}/events`;
const CONSENT_KEY = 'mm_tracking_consent'; // 'granted' | 'denied'
const ANON_KEY = 'mm_aid';
const SESSION_KEY = 'mm_session';
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const FLUSH_DELAY_MS = 3000;
const MAX_BATCH = 10;
export const CONSENT_EVENT = 'mm-consent-change';

let queue = [];
let flushTimer = null;
let listenersAttached = false;

// ---------- Đồng ý (consent) ----------

export function getConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY); // null = chưa chọn
  } catch {
    return 'denied';
  }
}

export function setConsent(value) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
    if (value === 'denied') {
      // Từ chối: xóa định danh và bỏ các sự kiện chưa gửi
      localStorage.removeItem(ANON_KEY);
      localStorage.removeItem(SESSION_KEY);
      queue = [];
    }
  } catch {
    // localStorage bị chặn: coi như không tracking
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

const hasConsent = () => typeof window !== 'undefined' && getConsent() === 'granted';

// ---------- Định danh ----------

const newId = () =>
  (typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);

function getAnonymousId() {
  let id = localStorage.getItem(ANON_KEY);
  if (!id) {
    id = newId();
    localStorage.setItem(ANON_KEY, id);
  }
  return id;
}

/**
 * Định danh để CÁ NHÂN HOÁ gợi ý (gửi kèm API gợi ý): chỉ có khi khách đã đồng ý cookie phân tích, ngược lại null
 * → server trả gợi ý chung, không đọc lịch sử xem hàng.
 */
export function personalizationId() {
  if (!hasConsent()) return null;
  try {
    return getAnonymousId();
  } catch {
    return null;
  }
}

function getSessionId() {
  const now = Date.now();
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    session = null;
  }
  if (!session || now - session.lastActivity > SESSION_TIMEOUT_MS) {
    session = { id: newId(), lastActivity: now };
  }
  session.lastActivity = now;
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session.id;
}

/** id dùng để gắn thống kê chatbot với phiên (null nếu khách chưa đồng ý). */
export function getTrackingIds() {
  if (!hasConsent()) return null;
  try {
    return { anonymousId: getAnonymousId(), sessionId: getSessionId() };
  } catch {
    return null;
  }
}

// ---------- Thu thập và gửi ----------

/**
 * Ghi 1 sự kiện. Không làm gì nếu khách chưa đồng ý.
 * @param {string} event tên sự kiện (backend chỉ nhận các sự kiện trong danh sách cho phép)
 * @param {object} properties thuộc tính dạng chuỗi / số / boolean
 */
export function track(event, properties = {}) {
  if (!hasConsent()) return;
  // Không ghi thao tác của quản trị viên để số liệu chỉ phản ánh khách mua hàng
  if (window.location.pathname.startsWith('/admin')) return;
  try {
    attachListeners();
    queue.push({
      event,
      anonymousId: getAnonymousId(),
      sessionId: getSessionId(),
      path: window.location.pathname,
      properties,
      timestamp: new Date().toISOString(),
    });
    if (queue.length >= MAX_BATCH) flush();
    else if (!flushTimer) flushTimer = setTimeout(() => flush(), FLUSH_DELAY_MS);
  } catch {
    // tracking không bao giờ được làm hỏng giao diện
  }
}

function flush(onPageHide = false) {
  clearTimeout(flushTimer);
  flushTimer = null;
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.splice(0, queue.length) });

  // Rời trang: sendBeacon (text/plain → không cần preflight CORS, trình duyệt gửi kể cả khi tab đóng)
  if (onPageHide && navigator.sendBeacon) {
    navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
    return;
  }
  const token = useAuthStore.getState().token;
  fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=UTF-8',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body,
    keepalive: true,
  }).catch(() => {});
}

function attachListeners() {
  if (listenersAttached) return;
  listenersAttached = true;
  const onHide = () => flush(true);
  window.addEventListener('pagehide', onHide);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') onHide();
  });
}
