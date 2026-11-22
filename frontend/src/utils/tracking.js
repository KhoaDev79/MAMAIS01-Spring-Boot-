/**
 * Link tra cứu vận chuyển SPX: admin dán link sau khi tạo vận đơn trên SPX → khách bấm ở trang Tra cứu đơn / chi tiết đơn / email.
 * Quy tắc giống server (OrderService.normalizeTrackingUrl): https, tên miền spx.vn (hoặc tên miền con), không chứa tài khoản.
 */
export const TRACKING_HOSTS = ['spx.vn'];
/** Trạng thái gắn được link: đã xác nhận (vừa tạo vận đơn), đang giao, đã giao (sửa lại link). */
export const TRACKING_STATUSES = ['confirmed', 'shipping', 'completed'];
const TRACKING_NUMBER = /^[A-Z0-9-]{4,40}$/;

export const canEditTracking = (order) => Boolean(order) && TRACKING_STATUSES.includes(order.orderStatus);

/** Link hợp lệ để hiện / lưu (https + tên miền SPX). */
export function isSpxTrackingUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim() || raw.trim().length > 500) return false;
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && !u.username && !u.password
      && TRACKING_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

export const isValidTrackingNumber = (v) => !v || TRACKING_NUMBER.test(String(v).trim().toUpperCase());

/** Đoán mã vận đơn có sẵn trong link SPX (vd …/track?SPXVN061234567890) để admin khỏi gõ lại. */
export function trackingNumberFromUrl(raw) {
  const m = typeof raw === 'string' ? raw.toUpperCase().match(/SPXVN[0-9A-Z]{6,30}/) : null;
  return m ? m[0] : '';
}

/** Khách chỉ thấy link khi đơn chưa hủy và link đúng SPX. */
export const customerTracking = (order) => (order && order.orderStatus !== 'cancelled' && isSpxTrackingUrl(order.trackingUrl)
  ? { url: order.trackingUrl.trim(), number: order.trackingNumber || '' } : null);
