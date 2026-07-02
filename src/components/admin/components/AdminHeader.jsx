"use client";
import useAuthStore from '@/store/useAuthStore';

const AdminHeader = ({ title }) => {
  const user = useAuthStore((s) => s.user);
  const today = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  });

  return (
    <header
      className="bg-white px-8 py-5 flex items-center justify-between sticky top-0 z-10"
      style={{ borderBottom: '1px solid #E5E5E5' }}
    >
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#111]">{title}</h1>
        <p className="text-xs text-[#6B6B6B] mt-0.5">{today}</p>
      </div>
      <div className="flex items-center gap-3">
        <div className="text-right hidden sm:block">
          <p className="text-xs font-medium text-[#111]">{user?.name}</p>
          <p className="text-[10px] tracking-widest text-[#6B6B6B] uppercase">Administrator</p>
        </div>
        <div className="w-8 h-8 rounded-full bg-[#111] flex items-center justify-center text-white text-xs font-semibold">
          {user?.name?.charAt(0)?.toUpperCase()}
        </div>
      </div>
    </header>
  );
};

export default AdminHeader;
