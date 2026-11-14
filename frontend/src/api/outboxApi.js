import axiosClient from './axiosClient.js';

// Hàng chờ sự kiện (email đơn hàng, đồng bộ tồn kho) — chỉ admin
export const getOutboxAPI = () => axiosClient.get('/admin/outbox');
export const retryOutboxEventAPI = (id) => axiosClient.post(`/admin/outbox/${id}/retry`);
export const retryAllFailedOutboxAPI = () => axiosClient.post('/admin/outbox/retry-failed');
