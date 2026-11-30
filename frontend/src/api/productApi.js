import axiosClient from './axiosClient.js';

export const getProductsAPI = (params) => axiosClient.get('/products', { params });
export const getFeaturedProductsAPI = () => axiosClient.get('/products/featured');
export const getProductBySlugAPI = (slug) => axiosClient.get(`/products/slug/${slug}`);
export const getProductByIdAPI = (id) => axiosClient.get(`/products/${id}`);
export const getRelatedProductsAPI = (id) => axiosClient.get(`/products/${id}/related`);
export const addReviewAPI = (id, data) => axiosClient.post(`/products/${id}/reviews`, data);
export const createProductAPI = (data) => axiosClient.post('/products', data);
export const updateProductAPI = (id, data) => axiosClient.put(`/products/${id}`, data);
export const deleteProductAPI = (id) => axiosClient.delete(`/products/${id}`);
/** Gợi ý "Hoàn thiện set đồ" theo giỏ hàng: ids / sizes = mảng id sản phẩm / size đang có trong giỏ. */
/** aid: định danh trình duyệt (chỉ khi khách đồng ý cookie) → gợi ý theo sở thích; bỏ trống → gợi ý chung. */
export const getCartRecommendationsAPI = ({ ids, sizes, limit = 4, aid }) =>
  axiosClient.get('/products/recommendations/cart', {
    params: { ids: ids.join(','), sizes: sizes.join(','), limit, ...(aid ? { aid } : {}) },
  });
