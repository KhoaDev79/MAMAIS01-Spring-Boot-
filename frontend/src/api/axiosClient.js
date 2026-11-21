import axios from 'axios';
import useAuthStore from '@/store/useAuthStore';

const axiosClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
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

// Response interceptor — handle 401 (auto logout)
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config.url.includes('/auth/login')) {
      if (typeof window !== 'undefined') {
        // Token hết hạn → xóa phiên. Chỉ ép sang /auth khi đang ở trang cần đăng nhập;
        // trang công khai (thanh toán, shop...) cho khách vãng lai ở nguyên đó.
        // Xóa cả trong bộ nhớ (trước đây chỉ xóa localStorage → giao diện vẫn như đang đăng nhập, lần ghi sau ghi lại token chết)
        useAuthStore.setState({ user: null, token: null });
        localStorage.removeItem('auth-store');
        const needLogin = /^\/(account|admin|wishlist)(\/|$)/.test(window.location.pathname);
        if (needLogin) {
          window.location.href = `/auth?from=${encodeURIComponent(window.location.pathname)}`;
        }
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
