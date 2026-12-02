import axiosClient from '@/api/axiosClient';

export const loginAPI = (data) => axiosClient.post('/auth/login', data);
// code: mã dùng 1 lần từ popup Google (luồng Authorization Code) — backend đổi lấy ID token bằng Client Secret và xác minh
export const googleLoginAPI = (code) => axiosClient.post('/auth/google', { code });
export const registerAPI = (data) => axiosClient.post('/auth/register', data);
export const getMeAPI = () => axiosClient.get('/auth/me');
export const updateMeAPI = (data) => axiosClient.put('/auth/me', data);
export const changePasswordAPI = (data) => axiosClient.put('/auth/change-password', data);
export const toggleWishlistAPI = (productId) => axiosClient.post(`/auth/wishlist/${productId}`);
export const getAllUsersAPI = (params) => axiosClient.get('/auth/users', { params });
export const toggleUserActiveAPI = (id) => axiosClient.put(`/auth/users/${id}/toggle-active`);
export const updateUserRoleAPI = (id, role) => axiosClient.put(`/auth/users/${id}/role`, { role });
export const updateUserInfoAPI = (id, data) => axiosClient.put(`/auth/users/${id}`, data);

// Quên mật khẩu bằng mã 6 số qua email
export const forgotPasswordAPI = (email) => axiosClient.post('/auth/forgot-password', { email });
export const resetPasswordAPI = (data) => axiosClient.post('/auth/reset-password', data);

// Đăng nhập không mật khẩu: kiểm tra email → (nhập họ tên nếu mới) → gửi mã 6 số → nhập mã
export const checkEmailAPI = (email) => axiosClient.post('/auth/email-code/check', { email });
// turnstileToken: token Cloudflare Turnstile (chứng minh người thật) — xem components/ui/Turnstile.jsx
export const emailCodeAPI = (email, { firstName, lastName, turnstileToken } = {}) =>
  axiosClient.post('/auth/email-code', { email, firstName, lastName, turnstileToken });
export const verifyEmailCodeAPI = (data) => axiosClient.post('/auth/email-code/verify', data);
