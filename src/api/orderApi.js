import axiosClient from './axiosClient.js';

export const createOrderAPI = (data) => axiosClient.post('/orders', data);
export const getMyOrdersAPI = (params) => axiosClient.get('/orders/my', { params });
export const getOrderByIdAPI = (id) => axiosClient.get(`/orders/${id}`);
export const cancelOrderAPI = (id, data) => axiosClient.put(`/orders/${id}/cancel`, data);

// Admin
export const getAllOrdersAPI = (params) => axiosClient.get('/admin/orders', { params });
export const getAdminStatsAPI = () => axiosClient.get('/admin/orders/stats');
export const getDetailedReportsAPI = (params) => axiosClient.get('/admin/orders/reports', { params });
export const updateOrderStatusAPI = (id, data) => axiosClient.put(`/admin/orders/${id}/status`, data);
export const updateOrderShippingAPI = (id, data) => axiosClient.put(`/admin/orders/${id}/shipping`, data);
