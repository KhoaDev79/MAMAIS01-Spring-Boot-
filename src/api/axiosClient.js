import axios from 'axios';

const axiosClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
    // Bỏ qua trang cảnh báo của ngrok free khi BE được expose qua ngrok
    'ngrok-skip-browser-warning': 'true',
  },
  timeout: 15000,
});

// Request interceptor — attach JWT token
axiosClient.interceptors.request.use(
  (config) => {
    // Read token from Zustand persist storage
    if (typeof window !== 'undefined') {
      const authStore = localStorage.getItem('auth-store');
      if (authStore) {
        try {
          const parsed = JSON.parse(authStore);
          const token = parsed?.state?.token;
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch {
          // Ignore parse errors
        }
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Các endpoint trả 401 nghĩa là sai thông tin đăng nhập, không phải hết phiên
const AUTH_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/google'];

// Response interceptor — 401 = token hết hạn / không hợp lệ / tài khoản bị khóa -> đăng xuất
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const url = error.config?.url || '';
    if (
      error.response?.status === 401 &&
      typeof window !== 'undefined' &&
      !AUTH_ENDPOINTS.some((p) => url.includes(p))
    ) {
      // Import động để tránh vòng lặp import (store -> authApi -> axiosClient)
      const { default: useAuthStore } = await import('@/store/useAuthStore');
      if (useAuthStore.getState().token) {
        useAuthStore.getState().logout();
        const { default: toast } = await import('react-hot-toast');
        toast.error('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', { id: 'session-expired' });
        // PrivateRoute / AdminRoute sẽ tự chuyển về /auth?from=... nếu trang hiện tại yêu cầu đăng nhập
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
