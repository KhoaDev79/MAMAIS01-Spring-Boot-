import axiosClient from './axiosClient.js';

export const validateCouponAPI = (data) => axiosClient.post('/coupons/validate', data);
export const getAdminCouponsAPI = () => axiosClient.get('/coupons');
export const createCouponAPI = (data) => axiosClient.post('/coupons', data);
export const updateCouponAPI = (id, data) => axiosClient.put(`/coupons/${id}`, data);
export const deleteCouponAPI = (id) => axiosClient.delete(`/coupons/${id}`);
export const toggleCouponAPI = (id) => axiosClient.put(`/coupons/${id}/toggle`);
