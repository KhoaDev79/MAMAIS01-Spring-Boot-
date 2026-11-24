/**
 * Gọi API backend từ phía server Next.js (metadata, sitemap). Chỉ dùng trong server component / route.
 * API_URL (chỉ server) cho phép trỏ khác trình duyệt, ví dụ khi chạy trong Docker.
 */
const BACKEND_URL = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';

/** Địa chỉ công khai của website (sitemap, link chia sẻ). Đặt NEXT_PUBLIC_SITE_URL khi đưa lên tên miền thật. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

/**
 * GET JSON, lưu đệm `revalidate` giây → { status, data }. Backend tắt / lỗi mạng → status 0, data null
 * (trang vẫn hiển thị, chỉ thiếu metadata).
 */
export async function fetchBackendResult(path, revalidate = 300) {
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, { next: { revalidate } });
    return { status: res.status, data: res.ok ? await res.json() : null };
  } catch {
    return { status: 0, data: null };
  }
}

/** Như trên nhưng chỉ trả dữ liệu (null khi lỗi). */
export async function fetchBackend(path, revalidate = 300) {
  return (await fetchBackendResult(path, revalidate)).data;
}

/**
 * GET JSON mới nhất (không lưu đệm ở Next — backend đã có cache Redis) cho dữ liệu admin đổi là phải thấy ngay:
 * ảnh website, bố cục trang. Chờ tối đa `timeoutMs`; backend chậm / lỗi → null (trang tự tải lại ở trình duyệt).
 */
export async function fetchBackendFresh(path, timeoutMs = 3000) {
  return (await fetchBackendFreshResult(path, timeoutMs)).data;
}

/** Như fetchBackendFresh nhưng kèm mã HTTP → { status, data } (vd phân biệt 404 với backend lỗi / chậm: status 0). */
export async function fetchBackendFreshResult(path, timeoutMs = 3000) {
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    return { status: res.status, data: res.ok ? await res.json() : null };
  } catch {
    return { status: 0, data: null };
  }
}
