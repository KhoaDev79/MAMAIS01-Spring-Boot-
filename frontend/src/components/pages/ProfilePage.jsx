"use client";
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ChevronDown } from 'lucide-react';
import axios from 'axios';
import useAuthStore from '@/store/useAuthStore';
import { changePasswordAPI } from '@/api/authApi';
import { useHasMounted } from '@/hooks/useHasMounted';

const profileFormFrom = (user) => {
  const addr = user?.addresses?.find(a => a.isDefault) || user?.addresses?.[0] || {};
  return {
    name: user?.name || '',
    phone: user?.phone || '',
    street: addr.street || '',
    ward: addr.ward || '',
    district: addr.district || '',
    province: addr.province || '',
  };
};

const ProfilePage = () => {
  const { user, updateProfile } = useAuthStore();
  const [profileForm, setProfileForm] = useState(() => profileFormFrom(user));

  // Tài khoản đổi (nạp xong từ localStorage / vừa lưu hồ sơ) → điền lại form theo dữ liệu mới
  const [prevUser, setPrevUser] = useState(user);
  if (user !== prevUser) {
    setPrevUser(user);
    if (user) setProfileForm(profileFormFrom(user));
  }
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [isSaving, setIsSaving] = useState(false);
  const [isChangingPw, setIsChangingPw] = useState(false);
  const [showPw, setShowPw] = useState({ current: false, new: false, confirm: false });

  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [wards, setWards] = useState([]);

  const [provinceCode, setProvinceCode] = useState('');
  const [districtCode, setDistrictCode] = useState('');
  const [wardCode, setWardCode] = useState('');

  useEffect(() => {
    document.title = 'Tài khoản — MAMAIS01';
    if (user) {
      const addr = user?.addresses?.find(a => a.isDefault) || user?.addresses?.[0] || {};
      axios.get('https://provinces.open-api.vn/api/p/').then((res) => {
        setProvinces(res.data);
        if (addr.province) {
          const p = res.data.find(x => x.name === addr.province);
          if (p) {
            setProvinceCode(p.code);
            axios.get(`https://provinces.open-api.vn/api/p/${p.code}?depth=2`).then((res2) => {
              setDistricts(res2.data.districts || []);
              if (addr.district) {
                const d = res2.data.districts.find(x => x.name === addr.district);
                if (d) {
                  setDistrictCode(d.code);
                  axios.get(`https://provinces.open-api.vn/api/d/${d.code}?depth=2`).then((res3) => {
                    setWards(res3.data.wards || []);
                    if (addr.ward) {
                      const w = res3.data.wards.find(x => x.name === addr.ward);
                      if (w) setWardCode(w.code);
                    }
                  });
                }
              }
            });
          }
        }
      }).catch(err => console.warn(err?.message || err));
    }
  }, [user]);

  const handleProvinceChange = (e) => {
    const code = e.target.value;
    const name = e.target.options[e.target.selectedIndex].text;
    setProvinceCode(code);
    setDistrictCode('');
    setWardCode('');
    setProfileForm((f) => ({ ...f, province: name, district: '', ward: '' }));

    setDistricts([]);
    setWards([]);
    if (code) {
      axios.get(`https://provinces.open-api.vn/api/p/${code}?depth=2`).then((res) => {
        setDistricts(res.data.districts || []);
      });
    }
  };

  const handleDistrictChange = (e) => {
    const code = e.target.value;
    const name = e.target.options[e.target.selectedIndex].text;
    setDistrictCode(code);
    setWardCode('');
    setProfileForm((f) => ({ ...f, district: name, ward: '' }));

    setWards([]);
    if (code) {
      axios.get(`https://provinces.open-api.vn/api/d/${code}?depth=2`).then((res) => {
        setWards(res.data.wards || []);
      });
    }
  };

  const handleWardChange = (e) => {
    const code = e.target.value;
    const name = e.target.options[e.target.selectedIndex].text;
    setWardCode(code);
    setProfileForm((f) => ({ ...f, ward: name }));
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    const updatedData = {
      name: profileForm.name,
      phone: profileForm.phone,
      addresses: [{
        fullName: profileForm.name,
        phone: profileForm.phone,
        street: profileForm.street,
        ward: profileForm.ward,
        district: profileForm.district,
        province: profileForm.province,
        isDefault: true
      }]
    };
    const result = await updateProfile(updatedData);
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

  const mounted = useHasMounted();
  if (!mounted) return null;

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
            className="ml-auto text-[10px] uppercase tracking-normal px-2 py-0.5 text-[#111]"
            style={{ border: '1px solid #E5E5E5' }}
          >
            {user?.role === 'admin' ? 'Admin' : 'Thành viên'}
          </span>
        </div>

        {/* Profile form */}
        <div className="py-8" style={{ borderBottom: '1px solid #E5E5E5' }}>
          <h2 className="text-xs uppercase tracking-normal text-[#6B6B6B] mb-6">THÔNG TIN CÁ NHÂN</h2>
          <form onSubmit={handleProfileSave} className="space-y-5">
            <div>
              <label className="block text-[10px] uppercase tracking-normal font-semibold text-[#6B6B6B] mb-3">Họ tên</label>
              <input
                value={profileForm.name}
                onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#111] placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] transition-colors"
                placeholder="Nguyễn Văn A"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-normal font-semibold text-[#6B6B6B] mb-3">Email</label>
              <input
                value={user?.email ?? ''}
                disabled
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#6B6B6B] opacity-50 cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-normal text-[#6B6B6B] mb-3">Số điện thoại</label>
              <input
                value={profileForm.phone}
                onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#111] placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] transition-colors"
                placeholder="0901234567"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-normal text-[#6B6B6B] mb-3">Địa chỉ</label>
              <input
                value={profileForm.street}
                onChange={(e) => setProfileForm((f) => ({ ...f, street: e.target.value }))}
                className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 text-sm text-[#111] placeholder-[#D4D4D4] focus:outline-none focus:border-[#111] transition-colors"
                placeholder="Số nhà, tên đường"
              />
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="relative">
                <label className="block text-[10px] uppercase tracking-normal text-[#6B6B6B] mb-3">Tỉnh/TP</label>
                <select value={provinceCode} onChange={handleProvinceChange} className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 pr-6 text-sm text-[#111] focus:outline-none focus:border-[#111] appearance-none cursor-pointer transition-colors">
                  <option value="">Chọn</option>
                  {provinces.map(p => <option key={p.code} value={p.code}>{p.name}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-0 top-9 text-[#6B6B6B] pointer-events-none" />
              </div>
              <div className="relative">
                <label className="block text-[10px] uppercase tracking-normal text-[#6B6B6B] mb-3">Quận/Huyện</label>
                <select value={districtCode} onChange={handleDistrictChange} disabled={!provinceCode} className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 pr-6 text-sm text-[#111] focus:outline-none focus:border-[#111] appearance-none cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  <option value="">Chọn</option>
                  {districts.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-0 top-9 text-[#6B6B6B] pointer-events-none" />
              </div>
              <div className="relative">
                <label className="block text-[10px] uppercase tracking-normal text-[#6B6B6B] mb-3">Phường/Xã</label>
                <select value={wardCode} onChange={handleWardChange} disabled={!districtCode} className="w-full bg-transparent border-b border-[#E5E5E5] px-0 py-3 pr-6 text-sm text-[#111] focus:outline-none focus:border-[#111] appearance-none cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  <option value="">Chọn</option>
                  {wards.map(w => <option key={w.code} value={w.code}>{w.name}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-0 top-9 text-[#6B6B6B] pointer-events-none" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="mt-6 bg-[#111] text-white text-xs uppercase tracking-normal font-medium px-8 py-3 hover:bg-[#333] disabled:opacity-50 transition-colors duration-150"
            >
              {isSaving ? 'ĐANG LƯU...' : 'LƯU THAY ĐỔI'}
            </button>
          </form>
        </div>

        {/* Password form */}
        <div className="py-8">
          <h2 className="text-xs uppercase tracking-normal text-[#6B6B6B] mb-6">BẢO MẬT</h2>
          <form onSubmit={handlePasswordChange} className="space-y-5">
            <div className="relative">
              <label className="block text-[10px] uppercase tracking-normal text-[#6B6B6B] mb-3">Mật khẩu hiện tại</label>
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
              <label className="block text-[10px] uppercase tracking-normal text-[#6B6B6B] mb-3">Mật khẩu mới</label>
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
              <label className="block text-[10px] uppercase tracking-normal text-[#6B6B6B] mb-3">Xác nhận mật khẩu mới</label>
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
              className="mt-2 bg-transparent text-[#111] text-xs uppercase tracking-normal font-medium px-8 py-3 hover:bg-[#F5F5F5] disabled:opacity-50 transition-colors duration-150"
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
