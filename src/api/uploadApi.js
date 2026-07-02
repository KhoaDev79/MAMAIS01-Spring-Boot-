import axiosClient from './axiosClient.js';

/**
 * Upload a single image to Cloudinary via server
 * @param {File} file
 * @returns {Promise<{url: string, publicId: string}>}
 */
export const uploadImageAPI = async (file) => {
  const formData = new FormData();
  formData.append('image', file);
  const res = await axiosClient.post('/upload/single', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
};

/**
 * Upload multiple images
 * @param {File[]} files
 */
export const uploadMultipleImagesAPI = async (files) => {
  const formData = new FormData();
  files.forEach((file) => formData.append('images', file));
  const res = await axiosClient.post('/upload/multiple', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
};
