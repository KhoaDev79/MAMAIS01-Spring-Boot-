import axiosClient from './axiosClient.js';

// Bố cục trang Shop do admin xếp ({ layout: { blocks: [{ type, productIds }] } | null })
export const getShopLayoutAPI = () => axiosClient.get('/shop-layout');
export const saveShopLayoutAPI = (blocks) => axiosClient.put('/admin/shop-layout', { blocks });
export const clearShopLayoutAPI = () => axiosClient.delete('/admin/shop-layout');
