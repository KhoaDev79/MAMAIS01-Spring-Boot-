import axiosClient from './axiosClient.js';

// Thẻ thành viên (9.2): tổng chi tiêu, hạng hiện tại, hạng kế, % tiến độ, danh sách hạng
export const getMembershipAPI = () => axiosClient.get('/users/me/membership');
