import axiosClient from './axiosClient.js';

// ===== Công khai
export const getActivePromotionsAPI = () => axiosClient.get('/promotions/active');
export const getPromotionAPI = (slug) => axiosClient.get(`/promotions/${encodeURIComponent(slug)}`);
/** Giá hiện tại của sản phẩm trong giỏ (chương trình vừa bắt đầu / kết thúc). */
export const getCurrentPricesAPI = (ids) => axiosClient.post('/promotions/prices', { ids });

// ===== Admin
export const getAdminPromotionsAPI = (params) => axiosClient.get('/admin/promotions', { params });
export const getAdminPromotionAPI = (id) => axiosClient.get(`/admin/promotions/${id}`);
export const previewPromotionAPI = (id) => axiosClient.get(`/admin/promotions/${id}/preview`);
export const createPromotionAPI = (data) => axiosClient.post('/admin/promotions', data);
export const updatePromotionAPI = (id, data) => axiosClient.put(`/admin/promotions/${id}`, data);
/** action: publish | pause | resume | end */
export const promotionActionAPI = (id, action, version) => axiosClient.post(`/admin/promotions/${id}/${action}`, { version });
export const duplicatePromotionAPI = (id) => axiosClient.post(`/admin/promotions/${id}/duplicate`);
export const deletePromotionAPI = (id) => axiosClient.delete(`/admin/promotions/${id}`);
export const checkPromotionConflictsAPI = (data) => axiosClient.post('/admin/promotions/conflicts', data);
