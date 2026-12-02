import axiosClient from './axiosClient.js';

// idempotencyKey: 1 khóa cho mỗi lần đặt hàng — gửi lại (bấm 2 lần, mạng chập chờn) không tạo đơn thứ 2
// turnstileToken: token Cloudflare Turnstile (chứng minh người thật) — gửi ở header vì body là chính đơn hàng
export const createOrderAPI = (data, idempotencyKey, turnstileToken) => {
  const headers = {};
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  if (turnstileToken) headers['CF-Turnstile-Response'] = turnstileToken;
  return axiosClient.post('/orders', data, { headers });
};
// Khách vãng lai tra cứu đơn bằng mã đơn + SĐT đặt hàng (không cần đăng nhập)
export const trackOrderAPI = (code, phone) => axiosClient.post('/orders/track', { code, phone });
export const getMyOrdersAPI = (params) => axiosClient.get('/orders/my', { params });
export const getOrderByIdAPI = (id) => axiosClient.get(`/orders/${id}`);

// Admin
export const getAllOrdersAPI = (params) => axiosClient.get('/admin/orders', { params });
export const getAdminStatsAPI = () => axiosClient.get('/admin/orders/stats');
export const getDetailedReportsAPI = (params) => axiosClient.get('/admin/orders/reports', { params });
export const updateOrderStatusAPI = (id, data) => axiosClient.put(`/admin/orders/${id}/status`, data);
export const updateOrderShippingAPI = (id, data) => axiosClient.put(`/admin/orders/${id}/shipping`, data);
// Link tra cứu SPX: { trackingUrl, trackingNumber?, notify? } — notify: đơn đã xác nhận → Đang giao + email; đang giao → gửi lại email
export const updateOrderTrackingAPI = (id, data) => axiosClient.put(`/admin/orders/${id}/tracking`, data);

// Trang tài khoản (9.3): số đơn theo trạng thái cho các tab
export const getMyOrderCountsAPI = () => axiosClient.get('/orders/my/counts');
