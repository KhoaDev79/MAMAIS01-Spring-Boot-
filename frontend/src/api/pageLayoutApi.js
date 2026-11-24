import axiosClient from './axiosClient.js';

// Bố cục trang The New / Trang chủ / Collections do admin xếp ({ layout: { blocks: [...] } | null })
// page: 'the-new' | 'home' | 'collections'
export const getPageLayoutAPI = (page) => axiosClient.get(`/page-layouts/${page}`);
export const savePageLayoutAPI = (page, blocks) => axiosClient.put(`/admin/page-layouts/${page}`, { blocks });
export const clearPageLayoutAPI = (page) => axiosClient.delete(`/admin/page-layouts/${page}`);
