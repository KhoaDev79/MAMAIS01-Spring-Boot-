"use client";
import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import AdminHeader from '@/components/admin/components/AdminHeader';
import Spinner from '@/components/ui/Spinner';
import { getAllUsersAPI, toggleUserActiveAPI } from '@/api/authApi';
import { formatDate } from '@/utils/formatCurrency';

const AdminCustomersPage = () => {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      const { data } = await getAllUsersAPI(params);
      setUsers(data.users);
      setPagination(data.pagination);
    } catch {
      toast.error('Không thể tải danh sách khách hàng');
    } finally {
      setIsLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    document.title = 'Quản lý khách hàng — Admin';
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleActive = async (user) => {
    const action = user.isActive ? 'khóa' : 'mở khóa';
    if (!window.confirm(`${action} tài khoản "${user.name}"?`)) return;
    try {
      await toggleUserActiveAPI(user._id);
      toast.success(`Đã ${action} tài khoản`);
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Thao tác thất bại');
    }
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

        <p className="text-xs text-[#6B6B6B] uppercase tracking-widest mb-6">{pagination.total} khách hàng</p>

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: '1px solid #E5E5E5' }}>
                  {['Khách hàng', 'Email', 'Vai trò', 'Ngày tạo', 'Trạng thái', 'Thao tác'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-[10px] font-medium text-[#6B6B6B] uppercase tracking-widest">{h}</th>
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
                      <span
                        className="text-[10px] uppercase tracking-widest px-2 py-0.5 text-[#111]"
                        style={{ border: '1px solid #E5E5E5' }}
                      >
                        {user.role === 'admin' ? 'Admin' : 'User'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-[#6B6B6B]">{formatDate(user.createdAt)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-[#111]">
                        <span className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-green-500' : 'bg-red-400'}`} />
                        {user.isActive ? 'Hoạt động' : 'Bị khóa'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {user.role !== 'admin' && (
                        <button
                          onClick={() => handleToggleActive(user)}
                          className={`text-xs uppercase tracking-widest transition-colors ${
                            user.isActive
                              ? 'text-[#6B6B6B] hover:text-red-500'
                              : 'text-[#6B6B6B] hover:text-green-600'
                          }`}
                        >
                          {user.isActive ? 'Khóa' : 'Mở khóa'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && (
              <div className="text-center py-16 text-xs text-[#6B6B6B] uppercase tracking-widest">Không tìm thấy khách hàng</div>
            )}
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="flex justify-center items-center gap-4 mt-8">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={page === 1}
              className="text-xs uppercase tracking-widest text-[#6B6B6B] hover:text-[#111] disabled:opacity-30 transition-colors"
            >
              ← Trước
            </button>
            <span className="text-xs text-[#6B6B6B]">{page} / {pagination.pages}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page === pagination.pages}
              className="text-xs uppercase tracking-widest text-[#6B6B6B] hover:text-[#111] disabled:opacity-30 transition-colors"
            >
              Sau →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminCustomersPage;
