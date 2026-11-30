"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { forgotPasswordAPI, resetPasswordAPI } from '@/api/authApi';
import { authUi } from '@/components/auth/EmailCodeLogin';
import CodeInput from '@/components/auth/CodeInput';
import FieldError from '@/components/ui/FieldError';
import useFieldErrors from '@/hooks/useFieldErrors';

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
  const [error, setError] = useState(''); // lỗi từ server → hộp đỏ trên form
  const fe = useFieldErrors('reset');     // lỗi từng ô → khung đỏ + focus ô đó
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
    if (!fe.show({ email: /^\S+@\S+\.\S+$/.test(value) ? '' : t('auth.invalidEmail') })) return;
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
    if (!fe.show({
      code: /^\d{6}$/.test(code) ? '' : t('auth.needCode'),
      password: password.length >= 8 ? '' : t('auth.pwShort'),
      confirm: password.length >= 8 && password !== confirm ? t('auth.pwMismatch') : '',
    })) return;
    setBusy(true); setError('');
    try {
      const { data } = await resetPasswordAPI({ email: email.trim(), code, newPassword: password });
      onDone(data);
    } catch (err) {
      const msg = err.response?.data?.message || '';
      // Lỗi về mã (sai / hết hạn / bị hủy) → báo ngay dưới ô mã và focus lại; lỗi khác → hộp đỏ chung
      if (/mã|code|hủy|hết hạn/i.test(msg)) {
        if (/hủy|hết hạn/.test(msg)) setCode(''); // mã bị hủy / hết hạn → xóa để khách xin mã mới
        fe.show({ code: msg });
      } else setError(msg || t('auth.resetFail'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button type="button" onClick={step === 'code' ? () => { setStep('email'); setError(''); setInfo(''); fe.reset(); } : onBack}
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
            <input {...fe.field('email')} type="email" autoFocus autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); fe.clear('email'); }}
              placeholder="EMAIL" className={inputCls} />
            <FieldError id={fe.errorId('email')}>{fe.errors.email}</FieldError>
          </label>
          <button type="submit" disabled={busy} className={btnCls}>
            {busy ? t('auth.sending') : <>{t('auth.sendCode')} <ArrowRight size={14} strokeWidth={1.5} className="transition-transform group-hover:translate-x-1" /></>}
          </button>
        </form>
      ) : (
        <form onSubmit={submitReset} className="space-y-6" noValidate>
          <div>
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">{t('auth.codeField')}</span>
            <CodeInput ref={codeRef} id={fe.idOf('code')} label={t('auth.codeField')} value={code}
              invalid={!!fe.errors.code} describedBy={fe.field('code')['aria-describedby']}
              onChange={(v) => { setCode(v); setError(''); fe.clear('code'); }} />
            <FieldError id={fe.errorId('code')} className="mt-3">{fe.errors.code}</FieldError>
          </div>
          <label className="block">
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">{t('auth.newPw')}</span>
            <div className="relative">
              <input {...fe.field('password')} type={showPw ? 'text' : 'password'} autoComplete="new-password" maxLength={72} value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); fe.clear('password'); }} placeholder={t('auth.newPwPh')} className={`${inputCls} pr-10`} />
              <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? t('auth.hidePw') : t('auth.showPw')}
                className="absolute right-0 top-1/2 -translate-y-1/2 p-2 text-[#BBBBBB] hover:text-[#111]">
                {showPw ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
            <FieldError id={fe.errorId('password')}>{fe.errors.password}</FieldError>
          </label>
          <label className="block">
            <span className="block text-[11px] uppercase text-[#6B6B6B] mb-1">{t('auth.confirmPw')}</span>
            <input {...fe.field('confirm')} type={showPw ? 'text' : 'password'} autoComplete="new-password" maxLength={72} value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setError(''); fe.clear('confirm'); }} className={inputCls} />
            <FieldError id={fe.errorId('confirm')}>{fe.errors.confirm}</FieldError>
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
