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

// Response interceptor — handle 401 (auto logout)
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config.url.includes('/auth/login')) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth-store');
        window.location.href = '/auth';
      }
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
