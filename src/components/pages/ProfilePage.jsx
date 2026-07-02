"use client";
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Eye, EyeOff } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import { changePasswordAPI } from '@/api/authApi';

const ProfilePage = () => {
  const { user, updateProfile } = useAuthStore();
  const [profileForm, setProfileForm] = useState({ name: '', phone: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [isChangingPw, setIsChangingPw] = useState(false);
  const [showPw, setShowPw] = useState({ current: false, new: false, confirm: false });

  useEffect(() => {
    document.title = 'Tài khoản — MAMAIS01';
    if (user) setProfileForm({ name: user.name || '', phone: user.phone || '' });
  }, [user]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    const result = await updateProfile(profileForm);
    setIsSaving(false);
    if (result.success) toast.success('Cập nhật thành công!');
    else toast.error(result.message);
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error('Mật khẩu xác nhận không khớp');
      return;
    }
    if (pwForm.newPassword.length < 6) {
      toast.error('Mật khẩu mới phải từ 6 ký tự');
      return;
    }
    setIsChangingPw(true);
    try {
      await changePasswordAPI({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
      toast.success('Đổi mật khẩu thành công!');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Đổi mật khẩu thất bại');
    } finally {
      setIsChangingPw(false);
    }
  };

  const togglePwVisibility = (field) => {
    setShowPw((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  return (
    <div className="min-h-screen pt-24 pb-16 bg-white">
      <div className="max-w-xl mx-auto px-4 sm:px-6">
        <h1 className="text-xl font-semibold tracking-tight text-[#111] mb-8">TÀI KHOẢN</h1>

        {/* Avatar section */}
        <div className="flex items-center gap-4 pb-8" style={{ borderBottom: '1px solid #E5E5E5' }}>
          <div className="w-12 h-12 rounded-full bg-[#111] flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
            {user?.name?.charAt(0)?.toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-semibold text-[#111]">{user?.name}</p>
            <p className="text-xs text-[#6B6B6B]">{user?.email}</p>
          </div>
          <span
            className="ml-auto text-[10px] uppercase tracking-wider px-2 py-0.5 text-[#111]"
            style={{ border: '1px solid #E5E5E5' }}
          >
            {user?.role === 'admin' ? 'Admin' : 'Thành viên'}
          </span>
        </div>

        {/* Profile form */}
        <div className="py-8" style={{ borderBottom: '1px solid #E5E5E5' }}>
          <h2 className="text-xs uppercase tracking-widest text-[#6B6B6B] mb-6">THÔNG TIN CÁ NHÂN</h2>
          <form onSubmit={handleProfileSave} className="space-y-5">
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-[#6B6B6B] mb-3">Họ tên</label>
              <input
                value={profileForm.name}
                onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#111] placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] transition-colors"
                placeholder="Nguyễn Văn A"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-[#6B6B6B] mb-3">Email</label>
              <input
                value={user?.email}
                disabled
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#6B6B6B] opacity-50 cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-[#6B6B6B] mb-3">Số điện thoại</label>
              <input
                value={profileForm.phone}
                onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#111] placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] transition-colors"
                placeholder="0901234567"
              />
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="mt-2 bg-[#111] text-white text-xs uppercase tracking-widest font-medium px-8 py-3 hover:bg-[#333] disabled:opacity-50 transition-colors duration-150"
            >
              {isSaving ? 'ĐANG LƯU...' : 'LƯU THAY ĐỔI'}
            </button>
          </form>
        </div>

        {/* Password form */}
        <div className="py-8">
          <h2 className="text-xs uppercase tracking-widest text-[#6B6B6B] mb-6">BẢO MẬT</h2>
          <form onSubmit={handlePasswordChange} className="space-y-5">
            <div className="relative">
              <label className="block text-[10px] uppercase tracking-widest text-[#6B6B6B] mb-3">Mật khẩu hiện tại</label>
              <input
                type={showPw.current ? 'text' : 'password'}
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 pr-10 text-sm text-[#111] placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] transition-colors"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => togglePwVisibility('current')}
                className="absolute right-0 top-8 p-1 text-[#6B6B6B] hover:text-[#111] transition-colors"
              >
                {showPw.current ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
            <div className="relative">
              <label className="block text-[10px] uppercase tracking-widest text-[#6B6B6B] mb-3">Mật khẩu mới</label>
              <input
                type={showPw.new ? 'text' : 'password'}
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 pr-10 text-sm text-[#111] placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] transition-colors"
                placeholder="Ít nhất 6 ký tự"
              />
              <button
                type="button"
                onClick={() => togglePwVisibility('new')}
                className="absolute right-0 top-8 p-1 text-[#6B6B6B] hover:text-[#111] transition-colors"
              >
                {showPw.new ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
            <div className="relative">
              <label className="block text-[10px] uppercase tracking-widest text-[#6B6B6B] mb-3">Xác nhận mật khẩu mới</label>
              <input
                type={showPw.confirm ? 'text' : 'password'}
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 pr-10 text-sm text-[#111] placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] transition-colors"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => togglePwVisibility('confirm')}
                className="absolute right-0 top-8 p-1 text-[#6B6B6B] hover:text-[#111] transition-colors"
              >
                {showPw.confirm ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
            <button
              type="submit"
              disabled={isChangingPw}
              className="mt-2 bg-transparent text-[#111] text-xs uppercase tracking-widest font-medium px-8 py-3 hover:bg-[#F5F5F5] disabled:opacity-50 transition-colors duration-150"
              style={{ border: '1px solid #111' }}
            >
              {isChangingPw ? 'ĐANG CẬP NHẬT...' : 'CẬP NHẬT MẬT KHẨU'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
