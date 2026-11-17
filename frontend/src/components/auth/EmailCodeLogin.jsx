"use client";
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { checkEmailAPI, emailCodeAPI, verifyEmailCodeAPI } from '@/api/authApi';

const RESEND_SECONDS = 60;

/**
 * Kiểu chữ / nút dùng chung cho các màn đăng nhập (mã email, mật khẩu, quên mật khẩu):
 * tiêu đề in hoa nét mảnh, ô nhập gạch chân, nút đen chữ in hoa, nút phụ viền mảnh.
 */
export const authUi = {
  title: 'text-[15px] sm:text-base font-normal uppercase tracking-[0.02em] text-[#111] mb-10',
  sub: 'text-[13px] leading-relaxed text-[#5A5A5A] -mt-6 mb-10',
  input: 'w-full bg-transparent border-0 border-b border-[#8A8A8A] focus:border-[#111] outline-none pb-2 pt-1 text-sm text-[#111] placeholder:text-[#8A8A8A] placeholder:uppercase placeholder:text-[13px] transition-colors',
  primary: 'w-full h-12 bg-[#111] text-white text-[13px] uppercase tracking-[0.02em] hover:bg-[#2A2A2A] disabled:bg-[#9E9E9E] transition-colors flex items-center justify-center gap-2',
  outline: 'w-full h-12 bg-white border border-[#111] text-[#111] text-[13px] uppercase tracking-[0.02em] hover:bg-[#F5F5F5] transition-colors flex items-center justify-center gap-3',
  link: 'text-[13px] text-[#111] underline underline-offset-4 hover:text-[#5A5A5A] transition-colors',
  back: 'mb-8 inline-flex items-center gap-1.5 text-xs text-[#5A5A5A] hover:text-[#111] transition-colors',
  error: 'mb-8 p-3 bg-red-50 text-red-600 text-xs border border-red-100',
};

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

/**
 * Đăng nhập không mật khẩu (cách chính):
 * 1) nhập email → "Tiếp tục" → kiểm tra email đã có tài khoản chưa;
 * 2) nếu email MỚI → hiện trang "Hoàn tất đăng ký" nhập Tên + Họ → "Tiếp tục" → gửi mã;
 *    nếu email CŨ → gửi mã ngay;
 * 3) nhập mã → đăng nhập (onDone nhận { token, user }). Gửi lại mã sau 60 giây; sai 5 lần thì mã bị hủy.
 * "Đăng nhập bằng mật khẩu" (onPassword) cho tài khoản cũ / admin.
 */
/** `onBackChange(fn | null)`: báo cho trang cha hành động "quay lại" của bước hiện tại (trang vẽ mũi tên trên logo). */
export default function EmailCodeLogin({ initialEmail = '', onGoogle, onPassword, onDone, googleError, onBackChange }) {
  const [step, setStep] = useState('email');          // 'email' | 'register' | 'code'
  const [email, setEmail] = useState(initialEmail);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(0);
  const codeRef = useRef(null);
  const firstNameRef = useRef(null);
  const shown = error || googleError;

  // bước "Hoàn tất đăng ký": nút quay lại là mũi tên ở góc trên logo (AuthPage), không phải dòng chữ trong form
  useEffect(() => {
    if (!onBackChange) return undefined;
    onBackChange(step === 'register' ? () => { setStep('email'); setError(''); } : null);
    return () => onBackChange(null);
  }, [step, onBackChange]);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Bước 1: kiểm tra email đã tồn tại chưa
  const checkEmail = async (e) => {
    e?.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) { setError('Vui lòng nhập email hợp lệ'); return; }
    setBusy(true); setError('');
    try {
      const { data } = await checkEmailAPI(value);
      if (data.exists) {
        // Email cũ → gửi mã ngay
        await emailCodeAPI(value);
        setStep('code');
        setCode('');
        setWait(RESEND_SECONDS);
        setTimeout(() => codeRef.current?.focus(), 50);
      } else {
        // Email mới → bước nhập họ tên
        setStep('register');
        setTimeout(() => firstNameRef.current?.focus(), 50);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể kiểm tra email, vui lòng thử lại');
    } finally {
      setBusy(false);
    }
  };

  // Bước 2 (user mới): gửi mã kèm họ tên
  const submitRegister = async (e) => {
    e?.preventDefault();
    const fn = firstName.trim();
    const ln = lastName.trim();
    if (!fn) { setError('Vui lòng nhập tên'); return; }
    if (!ln) { setError('Vui lòng nhập họ'); return; }
    setBusy(true); setError('');
    try {
      await emailCodeAPI(email.trim(), fn, ln);
      setStep('code');
      setCode('');
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(err.response?.data?.message || 'Không gửi được mã, vui lòng thử lại');
    } finally {
      setBusy(false);
    }
  };

  // Gửi lại mã (từ màn nhập mã)
  const resendCode = async (e) => {
    e?.preventDefault();
    setBusy(true); setError('');
    try {
      await emailCodeAPI(email.trim(), firstName.trim() || null, lastName.trim() || null);
      setCode('');
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(err.response?.data?.message || 'Không gửi được mã, vui lòng thử lại');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value) => {
    if (!/^\d{6}$/.test(value)) { setError('Nhập đủ mã 6 số trong email'); return; }
    setBusy(true); setError('');
    try {
      const { data } = await verifyEmailCodeAPI({ email: email.trim(), code: value });
      onDone(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không đăng nhập được, vui lòng thử lại');
      setCode('');
      setTimeout(() => codeRef.current?.focus(), 50);
    } finally {
      setBusy(false);
    }
  };

  const onCodeChange = (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(value);
    setError('');
    if (value.length === 6 && !busy) verify(value); // đủ 6 số thì tự đăng nhập
  };

  /* ── Bước 3: Nhập mã xác nhận ── */
  if (step === 'code') {
    return (
      <div>
        <button type="button" onClick={() => { setStep('email'); setError(''); }} className={authUi.back}>
          <ArrowLeft size={14} strokeWidth={1.5} /> Đổi email khác
        </button>
        <h1 className={authUi.title}>Nhập mã xác nhận</h1>
        <p className={authUi.sub}>
          Mã gồm 6 số đã được gửi tới <span className="text-[#111] break-all">{email.trim()}</span>. Mã có hiệu lực trong 10 phút.
        </p>

        {shown && <div role="alert" className={authUi.error}>{shown}</div>}

        <form onSubmit={(e) => { e.preventDefault(); verify(code); }} noValidate>
          <label htmlFor="login-code" className="sr-only">Mã xác nhận 6 số</label>
          <input ref={codeRef} id="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={onCodeChange} disabled={busy} placeholder="MÃ 6 SỐ"
            className={`${authUi.input} text-2xl tracking-[0.5em] placeholder:tracking-normal disabled:opacity-60`} />
          <button type="submit" disabled={busy || code.length !== 6} className={`${authUi.primary} mt-10`}>
            {busy ? <><Loader2 size={14} className="animate-spin" /> Đang đăng nhập…</> : 'Đăng nhập'}
          </button>
        </form>

        <p className="mt-6 text-[13px] text-[#5A5A5A]">
          Chưa nhận được mã?{' '}
          {wait > 0
            ? <span>Gửi lại sau {wait} giây.</span>
            : <button type="button" onClick={resendCode} disabled={busy} className={authUi.link}>Gửi lại mã</button>}
          <span className="block mt-1 text-xs text-[#8A8A8A]">Kiểm tra cả thư mục Spam / Quảng cáo.</span>
        </p>
      </div>
    );
  }

  /* ── Bước 2: Hoàn tất đăng ký (chỉ hiện cho email mới) ── */
  if (step === 'register') {
    return (
      <div>
        {!onBackChange && (
          <button type="button" onClick={() => { setStep('email'); setError(''); }} className={authUi.back}>
            <ArrowLeft size={14} strokeWidth={1.5} /> Quay lại
          </button>
        )}
        <h1 className={authUi.title}>Hoàn tất đăng ký của bạn</h1>
        <p className={authUi.sub}>
          Chúng tôi cần thêm thông tin về bạn để tạo tài khoản cho bạn trên MAMAIS01.
        </p>

        {shown && <div role="alert" className={authUi.error}>{shown}</div>}

        <form onSubmit={submitRegister} noValidate>
          {/* Email (hiển thị, không sửa được) */}
          <div className="mb-8">
            <label htmlFor="reg-email" className="block text-[11px] uppercase tracking-wider text-[#8A8A8A] mb-1">Email</label>
            <p id="reg-email" className="text-sm text-[#111] pb-2 border-b border-[#8A8A8A]">{email.trim()}</p>
          </div>

          {/* Tên */}
          <div className="mb-8">
            <label htmlFor="reg-firstname" className="sr-only">Tên</label>
            <input ref={firstNameRef} id="reg-firstname" type="text" autoComplete="given-name" value={firstName}
              onChange={(e) => { setFirstName(e.target.value); setError(''); }} placeholder="TÊN"
              maxLength={50} className={authUi.input} />
          </div>

          {/* Họ */}
          <div className="mb-8">
            <label htmlFor="reg-lastname" className="sr-only">Họ</label>
            <input id="reg-lastname" type="text" autoComplete="family-name" value={lastName}
              onChange={(e) => { setLastName(e.target.value); setError(''); }} placeholder="HỌ"
              maxLength={50} className={authUi.input} />
          </div>

          <button type="submit" disabled={busy} className={`${authUi.primary} mt-2`}>
            {busy ? <><Loader2 size={14} className="animate-spin" /> Đang gửi mã…</> : 'Tiếp tục'}
          </button>
        </form>
      </div>
    );
  }

  /* ── Bước 1: Nhập email ── */
  return (
    <div>
      <h1 className={authUi.title}>Đăng nhập hoặc đăng ký</h1>

      {shown && <div role="alert" className={authUi.error}>{shown}</div>}

      <form onSubmit={checkEmail} noValidate>
        <label htmlFor="login-email" className="sr-only">Email</label>
        <input id="login-email" type="email" autoComplete="email" value={email} placeholder="EMAIL"
          onChange={(e) => { setEmail(e.target.value); setError(''); }} className={authUi.input} />

        <button type="submit" disabled={busy} className={`${authUi.primary} mt-10`}>
          {busy ? <><Loader2 size={14} className="animate-spin" /> Đang kiểm tra…</> : 'Tiếp tục'}
        </button>
      </form>

      <h2 className={`${authUi.title} mt-16 !mb-5`}>Truy cập bằng</h2>
      <p className="text-[13px] leading-relaxed text-[#5A5A5A] mb-6">
        Bằng cách đăng nhập bằng tài khoản Google, tôi đồng ý liên kết tài khoản của mình, tuân thủ theo{' '}
        <Link href="/privacy" className="underline underline-offset-4 text-[#111] hover:text-[#5A5A5A]">Chính sách bảo mật và quyền riêng tư</Link>.
      </p>
      <div className="grid gap-3">
        <button type="button" onClick={onGoogle} className={authUi.outline}>
          <GoogleIcon /> Tiếp tục với Google
        </button>
        <button type="button" onClick={() => onPassword(email.trim())} className={authUi.outline}>
          Đăng nhập bằng mật khẩu
        </button>
      </div>
      <p className="mt-6">
        <Link href="/help" className={authUi.link}>Trợ giúp</Link>
      </p>
    </div>
  );
}
