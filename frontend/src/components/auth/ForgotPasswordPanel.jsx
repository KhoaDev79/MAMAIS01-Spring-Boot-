"use client";
import { useT } from '@/i18n/LanguageProvider';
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
  const { t } = useT();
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
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const sendCode = async (e) => {
    e?.preventDefault();
    const value = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(value)) { setError(t('auth.invalidEmail')); return; }
    setBusy(true); setError('');
    try {
      const { data } = await forgotPasswordAPI(value);
      setInfo(data.message);
      setStep('code');
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(err.response?.data?.message || t('auth.sendFail'));
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) { setError(t('auth.needCode')); return; }
    if (password.length < 8) { setError(t('auth.pwShort')); return; }
    if (password !== confirm) { setError(t('auth.pwMismatch')); return; }
    setBusy(true); setError('');
    try {
      const { data } = await resetPasswordAPI({ email: email.trim(), code, newPassword: password });
      onDone(data);
    } catch (err) {
      setError(err.response?.data?.message || t('auth.resetFail'));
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
        <ArrowLeft size={14} strokeWidth={1.5} /> {step === 'code' ? t('auth.changeEmail') : t('auth.backToLogin')}
      </button>

      <h2 className={authUi.title}>
        {step === 'email' ? t('auth.forgotTitle') : t('auth.codeTitle')}
      </h2>
      <p className={authUi.sub}>
        {step === 'email'
          ? t('auth.forgotSub')
          : <>{info} <span className="block mt-1">{t('auth.sentTo')} <b className="text-[#111] font-medium">{email.trim()}</b></span></>}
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
            {busy ? t('auth.sending') : <>{t('auth.sendCode')} <ArrowRight size={14} strokeWidth={1.5} className="transition-transform group-hover:translate-x-1" /></>}
          </button>
        </form>
      ) : (
        <form onSubmit={submitReset} className="space-y-6" noValidate>
          <label className="block">
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">{t('auth.codeField')}</span>
            <input ref={codeRef} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
              placeholder="••••••" className={`${inputCls} text-2xl tracking-[0.5em] font-semibold`} />
          </label>
          <label className="block">
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">{t('auth.newPw')}</span>
            <div className="relative">
              <input type={showPw ? 'text' : 'password'} autoComplete="new-password" maxLength={72} value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }} placeholder={t('auth.newPwPh')} className={`${inputCls} pr-10`} />
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? t('auth.hidePw') : t('auth.showPw')}
                className="absolute right-0 top-1/2 -translate-y-1/2 p-2 text-[#BBBBBB] hover:text-[#111]">
                {showPw ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
          </label>
          <label className="block">
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">{t('auth.confirmPw')}</span>
            <input type={showPw ? 'text' : 'password'} autoComplete="new-password" maxLength={72} value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setError(''); }} className={inputCls} />
          </label>
          <button type="submit" disabled={busy} className={`${btnCls} mt-2`}>
            {busy ? t('auth.processing') : <>{t('auth.resetPw')} <ArrowRight size={14} strokeWidth={1.5} className="transition-transform group-hover:translate-x-1" /></>}
          </button>
          <p className="text-center text-xs text-[#6B6B6B]">
            {t('auth.noCode')}{' '}
            {wait > 0
              ? <span>{t('auth.resendInShort', { n: wait })}</span>
              : <button type="button" onClick={sendCode} disabled={busy} className="text-[#111] underline underline-offset-2">{t('auth.resend')}</button>}
            <span className="block mt-1 text-[11px] text-[#BBBBBB]">{t('auth.checkSpamShort')}</span>
          </p>
        </form>
      )}
    </div>
  );
}
