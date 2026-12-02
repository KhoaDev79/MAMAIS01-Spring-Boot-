"use client";
import { useState, useEffect, useCallback } from 'react';
import { useUrlState } from '@/hooks/useUrlState';
import toast from 'react-hot-toast';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getAllUsersAPI, toggleUserActiveAPI, updateUserRoleAPI, updateUserInfoAPI } from '@/api/authApi';
import { formatDate } from '@/utils/formatCurrency';

// Giống nhãn ở trang hồ sơ của khách (i18n vi: account.profile.gender)
const GENDER_LABELS = { male: 'Nam', female: 'Nữ', other: 'Khác', undisclosed: 'Không muốn tiết lộ' };

const AdminCustomersPage = () => {
  const [search, setSearch] = useUrlState('q', ''); // giữ trên URL: F5 không mất ô tìm / trang
  const [page, setPage] = useUrlState('page', 1);

  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '' });

  const loadUsers = useCallback(async () => {
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      const { data } = await getAllUsersAPI(params);
      return data;
    } catch (error) {
      toast.error('Không thể tải danh sách khách hàng');
      throw error;
    }
  }, [page, search]);
  const { data, isLoading, reload: fetchUsers } = useAsyncData(loadUsers);
  const users = data?.users ?? [];
  const pagination = data?.pagination ?? { page: 1, pages: 1, total: 0 };

  useEffect(() => {
    document.title = 'Quản lý khách hàng — Admin';
  }, []);

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      await updateUserInfoAPI(editingUser._id, editForm);
      
      if (editForm.isActive !== editingUser.isActive) {
        await toggleUserActiveAPI(editingUser._id);
      }
      if (editForm.role !== editingUser.role) {
        await updateUserRoleAPI(editingUser._id, editForm.role);
      }
      
      toast.success('Đã cập nhật thông tin');
      setEditingUser(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cập nhật thất bại');
    }
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setEditForm({ 
      name: user.name || '', 
      email: user.email || '', 
      phone: user.phone || '', 
      gender: user.gender || '', // '' = chưa cập nhật (gửi '' khi đang có → xóa, có ghi nhật ký)
      isActive: user.isActive,
      role: user.role
    });
  };

  return (
    <div className="flex-1 overflow-auto bg-white">
      <AdminHeader title="Quản lý khách hàng" />
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex gap-4 mb-6">
          <input
            type="text"
            placeholder="Tìm theo tên hoặc email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="flex-1 bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#111] placeholder-[#6B6B6B] focus:outline-none focus:border-[#111] transition-colors"
          />
        </div>

        <p className="text-xs text-[#6B6B6B] uppercase tracking-normal mb-6">{pagination.total} khách hàng</p>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                  {['Khách hàng', 'Email', 'SĐT', 'Giới tính', 'Ngày tạo', 'Thao tác'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user._id} className="hover:bg-[#FAFAFA] transition-colors duration-100" style={{ borderBottom: '1px solid #F0F0F0' }}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#111] flex items-center justify-center font-semibold text-white text-xs flex-shrink-0">
                          {user.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <span className="text-sm font-medium text-[#111]">{user.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">{user.email}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">{user.phone || 'Chưa cập nhật'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">{GENDER_LABELS[user.gender] || 'Chưa cập nhật'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">{formatDate(user.createdAt)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => openEditModal(user)}
                          className="text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-blue-600 transition-colors"
                        >
                          Sửa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && (
              <div className="text-center py-16 text-xs text-[#6B6B6B] uppercase tracking-normal">Không tìm thấy khách hàng</div>
            )}
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="flex justify-center items-center gap-4 mt-8">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-[#111] disabled:opacity-30 transition-colors"
            >
              ← Trước
            </button>
            <span className="text-xs text-[#6B6B6B]">{page} / {pagination.pages}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page === pagination.pages}
              className="text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-[#111] disabled:opacity-30 transition-colors"
            >
              Sau →
            </button>
          </div>
        )}
      </div>
      {/* Edit Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white p-8 max-w-md w-full shadow-2xl relative">
            <button 
              onClick={() => setEditingUser(null)}
              className="absolute top-4 right-4 text-[#6B6B6B] hover:text-[#111]"
            >
              ✕
            </button>
            <h2 className="text-sm font-bold uppercase tracking-normal mb-6">Chỉnh sửa thông tin</h2>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-[#6B6B6B] uppercase tracking-normal mb-2">Họ tên</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({...editForm, name: e.target.value})}
                  className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-2 text-sm focus:outline-none focus:border-[#111] transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-[#6B6B6B] uppercase tracking-normal mb-2">Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({...editForm, email: e.target.value})}
                  className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-2 text-sm focus:outline-none focus:border-[#111] transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-[#6B6B6B] uppercase tracking-normal mb-2">Số điện thoại</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({...editForm, phone: e.target.value})}
                  className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-2 text-sm focus:outline-none focus:border-[#111] transition-colors"
                />
              </div>
              <div>
                <label htmlFor="edit-gender" className="block text-xs text-[#6B6B6B] uppercase tracking-normal mb-2">Giới tính</label>
                <select
                  id="edit-gender"
                  value={editForm.gender}
                  onChange={(e) => setEditForm({...editForm, gender: e.target.value})}
                  className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-2 text-sm focus:outline-none focus:border-[#111] transition-colors"
                >
                  <option value="">Chưa cập nhật</option>
                  {Object.entries(GENDER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              {editingUser?.role !== 'admin' && (
                <div>
                  <label className="block text-xs text-[#6B6B6B] uppercase tracking-normal mb-2">Trạng thái</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer text-sm text-[#111]">
                      <input 
                        type="radio" 
                        name="isActive" 
                        checked={editForm.isActive === true} 
                        onChange={() => setEditForm({...editForm, isActive: true})}
                        className="accent-black"
                      />
                      Hoạt động
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-sm text-[#111]">
                      <input 
                        type="radio" 
                        name="isActive" 
                        checked={editForm.isActive === false} 
                        onChange={() => setEditForm({...editForm, isActive: false})}
                        className="accent-black"
                      />
                      Khóa
                    </label>
                  </div>
                </div>
              )}
              
              <div>
                <label className="block text-xs text-[#6B6B6B] uppercase tracking-normal mb-2">Vai trò</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-[#111]">
                    <input 
                      type="radio" 
                      name="role" 
                      checked={editForm.role === 'user'} 
                      onChange={() => setEditForm({...editForm, role: 'user'})}
                      className="accent-black"
                    />
                    Khách hàng
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-[#111]">
                    <input 
                      type="radio" 
                      name="role" 
                      checked={editForm.role === 'admin'} 
                      onChange={() => setEditForm({...editForm, role: 'admin'})}
                      className="accent-black"
                    />
                    Admin
                  </label>
                </div>
              </div>
              <div className="pt-4">
                <button
                  type="submit"
                  className="w-full bg-[#111] text-white text-xs font-bold uppercase tracking-normal py-4 hover:bg-black transition-colors"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCustomersPage;
