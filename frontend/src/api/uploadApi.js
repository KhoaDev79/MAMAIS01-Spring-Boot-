import axiosClient from './axiosClient.js';

/**
 * Tải 1 ảnh lên Cloudinary qua backend (chỉ admin).
 * @param {File} file
 * @param {'products'|'collections'|'site'} folder thư mục trên Cloudinary
 * @param {(percent: number) => void} [onProgress] tiến độ 0–100
 * @returns {Promise<{url: string, publicId: string, width: number, height: number}>}
 */
export const uploadImageAPI = async (file, folder = 'products', onProgress) => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await axiosClient.post('/admin/upload', formData, {
    params: { folder },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: file?.type?.startsWith('video/') ? 600000 : 120000, // video tới 100 MB cần lâu hơn
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
    },
  });
  return res.data;
};

// Ảnh các vị trí trên website (trang chủ, banner Shop, menu…)
export const getSiteImagesAPI = () => axiosClient.get('/site-images');
export const updateSiteImageAPI = (key, data) => axiosClient.put(`/admin/site-images/${key}`, data);
export const resetSiteImageAPI = (key) => axiosClient.delete(`/admin/site-images/${key}`);
