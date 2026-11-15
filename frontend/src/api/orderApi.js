import axiosClient from './axiosClient.js';

// idempotencyKey: 1 khóa cho mỗi lần đặt hàng — gửi lại (bấm 2 lần, mạng chập chờn) không tạo đơn thứ 2
export const createOrderAPI = (data, idempotencyKey) =>
  axiosClient.post('/orders', data, idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined);
export const getMyOrdersAPI = (params) => axiosClient.get('/orders/my', { params });
export const getOrderByIdAPI = (id) => axiosClient.get(`/orders/${id}`);
export const cancelOrderAPI = (id, data) => axiosClient.put(`/orders/${id}/cancel`, data);

// Admin
export const getAllOrdersAPI = (params) => axiosClient.get('/admin/orders', { params });
export const getAdminStatsAPI = () => axiosClient.get('/admin/orders/stats');
export const getDetailedReportsAPI = (params) => axiosClient.get('/admin/orders/reports', { params });
export const updateOrderStatusAPI = (id, data) => axiosClient.put(`/admin/orders/${id}/status`, data);
export const updateOrderShippingAPI = (id, data) => axiosClient.put(`/admin/orders/${id}/shipping`, data);

// Trang tài khoản (9.3): số đơn theo trạng thái cho các tab
export const getMyOrderCountsAPI = () => axiosClient.get('/orders/my/counts');
