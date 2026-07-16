import axiosClient from './axiosClient';

export const getCollectionsAPI = (params) => {
  return axiosClient.get('/collections', { params });
};

export const createCollectionAPI = (data) => {
  return axiosClient.post('/collections', data);
};

export const updateCollectionAPI = (id, data) => {
  return axiosClient.put(`/collections/${id}`, data);
};

export const deleteCollectionAPI = (id) => {
  return axiosClient.delete(`/collections/${id}`);
};
