import axiosClient from './axiosClient.js';

// Admin — thống kê hành vi người dùng (User tracking) và chatbot
export const getAnalyticsAPI = (params) => axiosClient.get('/admin/analytics', { params });

// Admin — kho tri thức chatbot (Vector Database / RAG)
export const getKnowledgeStatusAPI = () => axiosClient.get('/admin/chatbot/knowledge');
export const syncKnowledgeAPI = () => axiosClient.post('/admin/chatbot/knowledge/sync');
