import axiosClient from './axiosClient.js';

export const createOrderAPI = (data) => axiosClient.post('/orders', data);
export const getMyOrdersAPI = (params) => axiosClient.get('/orders/my', { params });
export const getOrderByIdAPI = (id) => axiosClient.get(`/orders/${id}`);
export const cancelOrderAPI = (id, data) => axiosClient.put(`/orders/${id}/cancel`, data);

// Admin
export const getAllOrdersAPI = (params) => axiosClient.get('/orders/admin/all', { params });
export const getAdminStatsAPI = () => axiosClient.get('/orders/admin/stats');
export const getDetailedReportsAPI = (params) => axiosClient.get('/orders/admin/reports', { params });
export const updateOrderStatusAPI = (id, data) => axiosClient.put(`/orders/admin/${id}/status`, data);
