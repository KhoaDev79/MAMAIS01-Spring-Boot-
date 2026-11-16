"use client";
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Check, ShieldCheck } from 'lucide-react';
import { changePasswordAPI } from '@/api/authApi';
import useAuthStore from '@/store/useAuthStore';
import { Card, SectionHeader } from './AccountShell';

const MESSAGES = { 'Current password is incorrect': 'Mật khẩu hiện tại không đúng' };

function PasswordInput({ id, label, value, onChange, autoComplete, error }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] font-medium text-[#111] mb-1.5">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          maxLength={72}
          aria-invalid={!!error}
          className={`w-full h-12 rounded-xl border px-4 pr-12 text-sm text-[#111] outline-none transition-colors ${error ? 'border-[#DC2626]' : 'border-[#E5E5E5] focus:border-[#111]'}`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full flex items-center justify-center text-[#9E9E9E] hover:text-[#111]"
        >
          {show ? <EyeOff size={17} strokeWidth={1.5} /> : <Eye size={17} strokeWidth={1.5} />}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}

function Rule({ ok, children }) {
  return (
    <li className={`flex items-center gap-2 text-[13px] ${ok ? 'text-[#16A34A]' : 'text-[#6B6B6B]'}`}>
      <span className={`h-4 w-4 rounded-full flex items-center justify-center ${ok ? 'bg-[#16A34A] text-white' : 'border border-[#D4D4D4]'}`}>
        {ok && <Check size={11} strokeWidth={3} />}
      </span>
      {children}
    </li>
  );
}

export default function SecuritySection() {
  const user = useAuthStore((s) => s.user);
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => { document.title = 'Đổi mật khẩu — MAMAIS01'; }, []);

  const rules = {
    length: form.next.length >= 6,
    differs: !!form.next && form.next !== form.current,
    match: !!form.confirm && form.next === form.confirm,
  };
  const valid = !!form.current && rules.length && rules.differs && rules.match;

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid || saving) return;
    setSaving(true);
    try {
      const { data } = await changePasswordAPI({ currentPassword: form.current, newPassword: form.next });
      // Đổi mật khẩu đăng xuất mọi phiên cũ → dùng ngay token mới server trả về để không bị văng ra
      if (data?.token) useAuthStore.setState({ token: data.token });
      toast.success('Đổi mật khẩu thành công');
      setForm({ current: '', next: '', confirm: '' });
      setSubmitted(false);
    } catch (err) {
      const msg = err.response?.data?.message;
      toast.error(MESSAGES[msg] || msg || 'Đổi mật khẩu thất bại');
    } finally {
      setSaving(false);
    }
  };

  // Tài khoản tạo bằng mã email: chưa có mật khẩu → không có "mật khẩu hiện tại" để đổi
  if (user?.authProvider === 'email') {
    return (
      <div>
        <SectionHeader title="Đổi mật khẩu" />
        <Card className="p-6 flex gap-4">
          <span className="h-11 w-11 shrink-0 rounded-full bg-[#F5F5F5] flex items-center justify-center">
            <ShieldCheck size={22} strokeWidth={1.5} className="text-[#111]" />
          </span>
          <div className="text-[13px] leading-relaxed text-[#6B6B6B]">
            <p className="text-sm font-medium text-[#111]">Bạn đang đăng nhập bằng mã gửi qua email</p>
            <p className="mt-1">Tài khoản của bạn không cần mật khẩu: mỗi lần đăng nhập, MAMAIS01 gửi một mã 6 số tới {user.email}.</p>
            <p className="mt-2">Muốn có thêm mật khẩu? Đăng xuất, chọn <b className="text-[#111] font-medium">Đăng nhập bằng mật khẩu → Quên mật khẩu?</b> và làm theo hướng dẫn.</p>
          </div>
        </Card>
      </div>
    );
  }

  if (user?.authProvider === 'google') {
    return (
      <div>
        <SectionHeader title="Đổi mật khẩu" />
        <Card className="p-6 flex gap-4">
          <span className="h-11 w-11 shrink-0 rounded-full bg-[#F5F5F5] flex items-center justify-center">
            <ShieldCheck size={22} strokeWidth={1.5} className="text-[#111]" />
          </span>
          <div className="text-[13px] leading-relaxed text-[#6B6B6B]">
            <p className="text-sm font-medium text-[#111]">Tài khoản đăng nhập bằng Google</p>
            <p className="mt-1">Bạn đăng nhập bằng tài khoản Google nên không có mật khẩu riêng tại MAMAIS01. Để bảo mật, hãy quản lý mật khẩu và xác minh 2 bước trong tài khoản Google của bạn.</p>
            <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center h-10 px-4 rounded-full border border-[#D4D4D4] text-[13px] font-medium text-[#111] hover:border-[#111]">
              Mở bảo mật tài khoản Google
            </a>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <SectionHeader title="Đổi mật khẩu" />
      <Card className="p-5 sm:p-6 max-w-[520px]">
        <form onSubmit={submit} noValidate className="space-y-4">
          <input type="text" name="username" autoComplete="username" value={user?.email || ''} readOnly hidden />
          <PasswordInput id="pw-current" label="Mật khẩu hiện tại" value={form.current} autoComplete="current-password"
            onChange={(v) => setForm((f) => ({ ...f, current: v }))}
            error={submitted && !form.current ? 'Nhập mật khẩu hiện tại' : ''} />
          <PasswordInput id="pw-new" label="Mật khẩu mới" value={form.next} autoComplete="new-password"
            onChange={(v) => setForm((f) => ({ ...f, next: v }))} />
          <PasswordInput id="pw-confirm" label="Nhập lại mật khẩu mới" value={form.confirm} autoComplete="new-password"
            onChange={(v) => setForm((f) => ({ ...f, confirm: v }))}
            error={submitted && form.confirm && !rules.match ? 'Mật khẩu nhập lại không khớp' : ''} />
          <ul className="space-y-1.5 py-1">
            <Rule ok={rules.length}>Ít nhất 6 ký tự</Rule>
            <Rule ok={rules.differs}>Khác mật khẩu hiện tại</Rule>
            <Rule ok={rules.match}>Nhập lại khớp mật khẩu mới</Rule>
          </ul>
          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-[#111] text-white text-sm font-semibold hover:bg-[#333] disabled:bg-[#9E9E9E] transition-colors"
          >
            {saving ? 'Đang lưu…' : 'Cập nhật mật khẩu'}
          </button>
        </form>
      </Card>
    </div>
  );
}
