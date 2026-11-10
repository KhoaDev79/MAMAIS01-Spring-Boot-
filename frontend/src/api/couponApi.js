import axiosClient from './axiosClient.js';

export const validateCouponAPI = (data) => axiosClient.post('/coupons/validate', data);
export const getAdminCouponsAPI = () => axiosClient.get('/admin/coupons');
export const createCouponAPI = (data) => axiosClient.post('/admin/coupons', data);
export const updateCouponAPI = (id, data) => axiosClient.put(`/admin/coupons/${id}`, data);
export const deleteCouponAPI = (id) => axiosClient.delete(`/admin/coupons/${id}`);
export const toggleCouponAPI = (id) => axiosClient.put(`/admin/coupons/${id}/toggle`);
