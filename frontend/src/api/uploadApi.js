import axiosClient from './axiosClient.js';

/**
 * Upload a single image to Cloudinary via server
 * @param {File} file
 * @returns {Promise<{url: string, publicId: string}>}
 */
export const uploadImageAPI = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await axiosClient.post('/admin/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
};

/**
 * Upload multiple images
 * @param {File[]} files
 */
export const uploadMultipleImagesAPI = async (files) => {
  const uploadPromises = files.map(file => uploadImageAPI(file));
  const results = await Promise.all(uploadPromises);
  // Flatten array of results or adapt based on usage
  return results;
};
