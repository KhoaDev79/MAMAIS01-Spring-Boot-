"use client";
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { forgotPasswordAPI, resetPasswordAPI } from '@/api/authApi';
import { authUi } from '@/components/auth/EmailCodeLogin';

const RESEND_SECONDS = 60;

const inputCls = authUi.input;
const btnCls = `group ${authUi.primary}`;

/**
 * Quên mật khẩu (2 bước, ngay trong khung đăng nhập):
 * 1) nhập email → server luôn trả cùng 1 câu (không lộ email nào đã đăng ký);
 * 2) nhập mã 6 số trong email + mật khẩu mới → đăng nhập luôn (onDone nhận { token, user }).
 * Gửi lại mã sau 60 giây; sai 5 lần thì mã bị hủy (server báo số lần còn lại).
 */
export default function ForgotPasswordPanel({ initialEmail = '', onBack, onDone }) {
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [wait, setWait] = useState(0);
  const codeRef = useRef(null);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const sendCode = async (e) => {
    e?.preventDefault();
    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) { setError('Vui lòng nhập email hợp lệ'); return; }
    setBusy(true); setError('');
    try {
      const { data } = await forgotPasswordAPI(value);
      setInfo(data.message);
      setStep('code');
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(err.response?.data?.message || 'Không gửi được mã, vui lòng thử lại');
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) { setError('Nhập đủ mã 6 số trong email'); return; }
    if (password.length < 6) { setError('Mật khẩu mới cần ít nhất 6 ký tự'); return; }
    if (password !== confirm) { setError('Mật khẩu nhập lại không khớp'); return; }
    setBusy(true); setError('');
    try {
      const { data } = await resetPasswordAPI({ email: email.trim(), code, newPassword: password });
      onDone(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không đặt lại được mật khẩu, vui lòng thử lại');
      // Mã bị hủy / hết hạn → xóa ô mã để khách xin mã mới
      if (/hủy|hết hạn/.test(err.response?.data?.message || '')) setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button type="button" onClick={step === 'code' ? () => { setStep('email'); setError(''); setInfo(''); } : onBack}
        className={authUi.back}>
        <ArrowLeft size={14} strokeWidth={1.5} /> {step === 'code' ? 'Đổi email khác' : 'Quay lại đăng nhập'}
      </button>

      <h2 className={authUi.title}>
        {step === 'email' ? 'Quên mật khẩu' : 'Nhập mã xác nhận'}
      </h2>
      <p className={authUi.sub}>
        {step === 'email'
          ? 'Nhập email đã đăng ký, chúng tôi sẽ gửi mã xác nhận gồm 6 số để bạn đặt mật khẩu mới.'
          : <>{info} <span className="block mt-1">Gửi tới: <b className="text-[#111] font-medium">{email.trim()}</b></span></>}
      </p>

      {error && (
        <div role="alert" className={authUi.error}>{error}</div>
      )}

      {step === 'email' ? (
        <form onSubmit={sendCode} className="space-y-8" noValidate>
          <label className="block">
            <span className="sr-only">Email</span>
            <input type="email" autoFocus autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }}
              placeholder="EMAIL" className={inputCls} />
          </label>
          <button type="submit" disabled={busy} className={btnCls}>
            {busy ? 'Đang gửi…' : <>Gửi mã xác nhận <ArrowRight size={14} strokeWidth={1.5} className="transition-transform group-hover:translate-x-1" /></>}
          </button>
        </form>
      ) : (
        <form onSubmit={submitReset} className="space-y-6" noValidate>
          <label className="block">
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">Mã xác nhận (6 số)</span>
            <input ref={codeRef} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
              placeholder="••••••" className={`${inputCls} text-2xl tracking-[0.5em] font-semibold`} />
          </label>
          <label className="block">
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">Mật khẩu mới</span>
            <div className="relative">
              <input type={showPw ? 'text' : 'password'} autoComplete="new-password" maxLength={72} value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }} placeholder="Ít nhất 6 ký tự" className={`${inputCls} pr-10`} />
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="absolute right-0 top-1/2 -translate-y-1/2 p-2 text-[#BBBBBB] hover:text-[#111]">
                {showPw ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
          </label>
          <label className="block">
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">Nhập lại mật khẩu mới</span>
            <input type={showPw ? 'text' : 'password'} autoComplete="new-password" maxLength={72} value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setError(''); }} className={inputCls} />
          </label>
          <button type="submit" disabled={busy} className={`${btnCls} mt-2`}>
            {busy ? 'Đang xử lý…' : <>Đặt lại mật khẩu <ArrowRight size={14} strokeWidth={1.5} className="transition-transform group-hover:translate-x-1" /></>}
          </button>
          <p className="text-center text-xs text-[#6B6B6B]">
            Chưa nhận được mã?{' '}
            {wait > 0
              ? <span>Gửi lại sau {wait} giây</span>
              : <button type="button" onClick={sendCode} disabled={busy} className="text-[#111] underline underline-offset-2">Gửi lại mã</button>}
            <span className="block mt-1 text-[11px] text-[#BBBBBB]">Kiểm tra cả thư mục Spam / Quảng cáo</span>
          </p>
        </form>
      )}
    </div>
  );
}
