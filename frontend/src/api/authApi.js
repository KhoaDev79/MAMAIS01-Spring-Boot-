import axiosClient from '@/api/axiosClient';

export const loginAPI = (data) => axiosClient.post('/auth/login', data);
export const googleLoginAPI = (accessToken) => axiosClient.post('/auth/google', { accessToken });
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

// Đăng nhập không mật khẩu: gửi mã 6 số qua email → nhập mã (email chưa có tài khoản thì tạo luôn)
export const emailCodeAPI = (email) => axiosClient.post('/auth/email-code', { email });
export const verifyEmailCodeAPI = (data) => axiosClient.post('/auth/email-code/verify', data);
