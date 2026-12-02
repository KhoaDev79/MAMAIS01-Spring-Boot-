"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { emailCodeAPI, verifyEmailCodeAPI, updateMeAPI } from '@/api/authApi';
import useAuthStore from '@/store/useAuthStore';
import CodeInput from '@/components/auth/CodeInput';
import { GOOGLE_ENABLED } from '@/components/GoogleProvider';
import FieldError from '@/components/ui/FieldError';
import useFieldErrors from '@/hooks/useFieldErrors';
import Turnstile, { TURNSTILE_ENABLED } from '@/components/ui/Turnstile';

const RESEND_SECONDS = 60;

/**
 * Kiểu chữ / nút dùng chung cho các màn đăng nhập (mã email, mật khẩu, quên mật khẩu):
 * tiêu đề in hoa nét mảnh, ô nhập gạch chân, nút đen chữ in hoa, nút phụ viền mảnh.
 */
export const authUi = {
  title: 'text-[12px] sm:text-base font-normal uppercase tracking-[0.02em] text-[#111] mb-10',
  sub: 'text-[12px] sm:text-[13px] leading-relaxed text-[#5A5A5A] -mt-6 mb-10',
  input: 'w-full bg-transparent border-0 border-b border-[#8A8A8A] focus:border-[#111] outline-none pb-2 pt-1 text-sm text-[#111] placeholder:text-[#8A8A8A] placeholder:uppercase placeholder:text-[13px] transition-colors',
  primary: 'w-full h-12 bg-[#111] text-white text-[12px] sm:text-[13px] uppercase tracking-[0.02em] hover:bg-[#2A2A2A] disabled:bg-[#9E9E9E] transition-colors flex items-center justify-center gap-2',
  outline: 'w-full h-12 bg-white border border-[#111] text-[#111] text-[12px] sm:text-[13px] uppercase tracking-[0.02em] hover:bg-[#F5F5F5] transition-colors flex items-center justify-center gap-3',
  link: 'text-[12px] sm:text-[13px] text-[#111] underline underline-offset-4 hover:text-[#5A5A5A] transition-colors',
  back: 'mb-8 inline-flex items-center gap-1.5 text-xs text-[#5A5A5A] hover:text-[#111] transition-colors',
  error: 'mb-8 p-3 bg-red-50 text-red-600 text-xs border border-red-100',
};

/**
 * Đăng nhập / đăng ký không mật khẩu (cách chính):
 * 1) nhập email → "Tiếp tục" → gửi mã ngay (KHÔNG hỏi trước email đã có tài khoản chưa: không để ai dò được
 *    email nào là khách của shop);
 * 2) nhập mã → đăng nhập; email MỚI thì tài khoản được tạo lúc này (server trả newAccount);
 * 3) tài khoản mới → trang "Hoàn tất đăng ký" nhập Tên + Họ (đã chứng minh chủ email nên mới hỏi) → onDone.
 * Gửi lại mã sau 60 giây; sai 5 lần thì mã bị hủy. "Đăng nhập bằng mật khẩu" (onPassword) cho tài khoản cũ / admin.
 */
/** `onBackChange(fn | null)`: báo cho trang cha hành động "quay lại" của bước hiện tại (trang vẽ mũi tên trên logo). */
export default function EmailCodeLogin({ initialEmail = '', googleButton, onPassword, onDone, googleError, onBackChange }) {
  const { t } = useT();
  const [step, setStep] = useState('email');          // 'email' | 'code' | 'register' (sau khi nhập đúng mã)
  const [pendingAuth, setPendingAuth] = useState(null); // kết quả đăng nhập của tài khoản mới, chờ nhập họ tên
  const [email, setEmail] = useState(initialEmail);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); // lỗi chung (Google, lưu họ tên) → hộp đỏ trên form
  const fe = useFieldErrors('login');     // lỗi từng ô (email, mã, tên, họ) → khung đỏ + focus ô đó
  const [wait, setWait] = useState(0);
  const codeRef = useRef(null);
  const firstNameRef = useRef(null);
  // Cloudflare Turnstile: token "người thật" bắt buộc khi gửi mã (chống bot spam email); dùng 1 lần → gửi xong lấy token mới
  const [humanToken, setHumanToken] = useState('');
  const [humanError, setHumanError] = useState(''); // bấm gửi khi chưa xác minh xong → chữ đỏ dưới ô xác minh
  const turnstileRef = useRef(null);
  const onHumanToken = useCallback((token) => { setHumanToken(token); if (token) setHumanError(''); }, []);
  /** Chưa có token → báo dưới ô xác minh + cuộn tới đó; trả về true nếu đã xác minh (hoặc Turnstile tắt). */
  const humanOk = () => {
    if (!TURNSTILE_ENABLED || humanToken) return true;
    setHumanError(t('auth.humanCheck'));
    turnstileRef.current?.focus();
    return false;
  };
  const shown = error || googleError;

  // bước "Hoàn tất đăng ký": nút quay lại là mũi tên ở góc trên logo (AuthPage), không phải dòng chữ trong form
  useEffect(() => {
    if (!onBackChange) return undefined;
    onBackChange(null); // bước "Hoàn tất đăng ký" diễn ra sau khi đã đăng nhập: không quay lại được
    return () => onBackChange(null);
  }, [step, onBackChange]);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  // Bước 1: gửi mã tới email (có hay chưa có tài khoản đều như nhau)
  const sendCode = async (e) => {
    e?.preventDefault();
    const value = email.trim();
    if (!fe.show({ email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? '' : t('auth.invalidEmail') })) return;
    if (!humanOk()) return;
    setBusy(true); setError('');
    try {
      await emailCodeAPI(value, { turnstileToken: humanToken });
      setHumanError('');
      setStep('code');
      setCode('');
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      fe.show({ email: err.response?.data?.message || t('auth.sendFail') });
    } finally {
      turnstileRef.current?.reset();
      setBusy(false);
    }
  };

  // Bước 3 (tài khoản mới, đã đăng nhập): lưu họ tên rồi hoàn tất
  const submitRegister = async (e) => {
    e?.preventDefault();
    const fn = firstName.trim();
    const ln = lastName.trim();
    if (!fe.show({ firstname: fn ? '' : t('auth.needFirst'), lastname: ln ? '' : t('auth.needLast') })) return;
    setBusy(true); setError('');
    try {
      const name = `${ln} ${fn}`; // kiểu Việt Nam: Họ Tên
      useAuthStore.setState({ token: pendingAuth.token, user: pendingAuth.user }); // để gọi API bằng phiên mới
      const { data } = await updateMeAPI({ name });
      onDone({ ...pendingAuth, user: { ...pendingAuth.user, ...(data?.user || { name }) } });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.registerFail'));
    } finally {
      setBusy(false);
    }
  };

  // Gửi lại mã (từ màn nhập mã)
  const resendCode = async (e) => {
    e?.preventDefault();
    if (!humanOk()) return;
    setBusy(true); setError(''); fe.reset();
    try {
      await emailCodeAPI(email.trim(), { turnstileToken: humanToken });
      setCode('');
      setWait(RESEND_SECONDS);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      fe.show({ code: err.response?.data?.message || t('auth.sendFail') });
    } finally {
      turnstileRef.current?.reset();
      setBusy(false);
    }
  };

  const verify = async (value) => {
    if (!fe.show({ code: /^\d{6}$/.test(value) ? '' : t('auth.needCode') })) return;
    setBusy(true); setError('');
    try {
      const { data } = await verifyEmailCodeAPI({ email: email.trim(), code: value });
      if (data.newAccount) {
        // Tài khoản vừa được tạo → hỏi họ tên (giờ mới biết là khách mới, sau khi đã chứng minh chủ email)
        setPendingAuth(data);
        setStep('register');
        setTimeout(() => firstNameRef.current?.focus(), 50);
        return;
      }
      onDone(data);
    } catch (err) {
      // Mã sai / hết hạn → báo ngay dưới 6 ô, xóa mã cũ, focus lại để nhập lại
      setCode('');
      fe.show({ code: err.response?.data?.message || t('auth.loginFail') });
    } finally {
      setBusy(false);
    }
  };

  const onCodeChange = (value) => {
    setCode(value);
    setError(''); fe.clear('code');
    if (value.length === 6 && !busy) verify(value); // đủ 6 số thì tự đăng nhập
  };

  /* ── Bước 3: Nhập mã xác nhận ── */
  if (step === 'code') {
    return (
      <div>
        <button type="button" onClick={() => { setStep('email'); setError(''); setHumanError(''); fe.reset(); }} className={authUi.back}>
          <ArrowLeft size={14} strokeWidth={1.5} /> {t('auth.changeEmail')}
        </button>
        <h1 className={authUi.title}>{t('auth.codeTitle')}</h1>
        <p className={authUi.sub}>
          {t('auth.codeSentPre')} <span className="text-[#111] break-all">{email.trim()}</span>{t('auth.codeSentPost')}
        </p>

        {shown && <div role="alert" className={authUi.error}>{shown}</div>}

        <form onSubmit={(e) => { e.preventDefault(); verify(code); }} noValidate>
          <CodeInput ref={codeRef} id={fe.idOf('code')} label={t('auth.codeLabel')} value={code} onChange={onCodeChange} disabled={busy}
            invalid={!!fe.errors.code} describedBy={fe.field('code')['aria-describedby']} />
          <FieldError id={fe.errorId('code')} className="mt-3">{fe.errors.code}</FieldError>
          <button type="submit" disabled={busy || code.length !== 6} className={`${authUi.primary} mt-10`}>
            {busy ? <><Loader2 size={14} className="animate-spin" /> {t('auth.signingIn')}</> : t('auth.signIn')}
          </button>
        </form>

        <p className="mt-6 text-[12px] sm:text-[13px] text-[#5A5A5A]">
          {t('auth.noCode')}{' '}
          {wait > 0
            ? <span>{t('auth.resendIn', { n: wait })}</span>
            : <button type="button" onClick={resendCode} disabled={busy} className={authUi.link}>{t('auth.resend')}</button>}
          <span className="block mt-1 text-xs text-[#8A8A8A]">{t('auth.checkSpam')}</span>
        </p>
        {/* xác minh người thật cho nút "Gửi lại mã" */}
        <Turnstile ref={turnstileRef} action="login" onToken={onHumanToken} error={humanError} className="mt-4" />
      </div>
    );
  }

  /* ── Bước 2: Hoàn tất đăng ký (chỉ hiện cho email mới) ── */
  if (step === 'register') {
    return (
      <div>
        <h1 className={authUi.title}>{t('auth.registerTitle')}</h1>
        <p className={authUi.sub}>
          {t('auth.registerSub')}
        </p>

        {shown && <div role="alert" className={authUi.error}>{shown}</div>}

        <form onSubmit={submitRegister} noValidate>
          {/* Email (hiển thị, không sửa được) */}
          <div className="mb-8">
            <label htmlFor="reg-email" className="block text-[11px] uppercase tracking-wider text-[#8A8A8A] mb-1">Email</label>
            <p id="reg-email" className="text-[12px] sm:text-sm text-[#111] pb-2 border-b border-[#8A8A8A]">{email.trim()}</p>
          </div>

          {/* Tên */}
          <div className="mb-8">
            <label htmlFor={fe.idOf('firstname')} className="sr-only">{t('auth.firstName')}</label>
            <input ref={firstNameRef} {...fe.field('firstname')} type="text" autoComplete="given-name" value={firstName}
              onChange={(e) => { setFirstName(e.target.value); setError(''); fe.clear('firstname'); }} placeholder={t('auth.firstNamePh')}
              maxLength={50} className={authUi.input} />
            <FieldError id={fe.errorId('firstname')}>{fe.errors.firstname}</FieldError>
          </div>

          {/* Họ */}
          <div className="mb-8">
            <label htmlFor={fe.idOf('lastname')} className="sr-only">{t('auth.lastName')}</label>
            <input {...fe.field('lastname')} type="text" autoComplete="family-name" value={lastName}
              onChange={(e) => { setLastName(e.target.value); setError(''); fe.clear('lastname'); }} placeholder={t('auth.lastNamePh')}
              maxLength={50} className={authUi.input} />
            <FieldError id={fe.errorId('lastname')}>{fe.errors.lastname}</FieldError>
          </div>

          <button type="submit" disabled={busy} className={`${authUi.primary} mt-2`}>
            {busy ? <><Loader2 size={14} className="animate-spin" /> {t('auth.saving')}</> : t('auth.continue')}
          </button>
          <button type="button" onClick={() => onDone(pendingAuth)} disabled={busy} className={`${authUi.link} mt-6 block mx-auto`}>
            {t('auth.skipName')}
          </button>
        </form>
      </div>
    );
  }

  /* ── Bước 1: Nhập email ── */
  return (
    <div>
      <h1 className={authUi.title}>{t('auth.title')}</h1>

      {shown && <div role="alert" className={authUi.error}>{shown}</div>}

      <form onSubmit={sendCode} noValidate>
        <label htmlFor={fe.idOf('email')} className="sr-only">Email</label>
        <input {...fe.field('email')} type="email" autoComplete="email" value={email} placeholder="EMAIL"
          onChange={(e) => { setEmail(e.target.value); setError(''); fe.clear('email'); }} className={authUi.input} />
        <FieldError id={fe.errorId('email')}>{fe.errors.email}</FieldError>
        {/* xác minh người thật (Cloudflare Turnstile) */}
        <Turnstile ref={turnstileRef} action="login" onToken={onHumanToken} error={humanError} className="mt-6" />

        <button type="submit" disabled={busy} className={`${authUi.primary} mt-10`}>
          {busy ? <><Loader2 size={14} className="animate-spin" /> {t('auth.checking')}</> : t('auth.continue')}
        </button>
      </form>

      <h2 className={`${authUi.title} mt-16 !mb-5`}>{t('auth.accessWith')}</h2>
      {GOOGLE_ENABLED && (
        <p className="text-[12px] sm:text-[13px] leading-relaxed text-[#5A5A5A] mb-6">
          {t('auth.googleConsent')}{' '}
          <Link href="/privacy" className="whitespace-nowrap underline underline-offset-4 text-[#111] hover:text-[#5A5A5A]">{t('auth.privacy')}</Link>.
        </p>
      )}
      <div className="grid gap-3">
        {googleButton /* nút "Sign in with Google" chính thức; không cấu hình Client ID → không hiện */}
        <button type="button" onClick={() => onPassword(email.trim())} className={authUi.outline}>
          {t('auth.pwTitle')}
        </button>
      </div>
      <p className="mt-6">
        <Link href="/help" className={authUi.link}>{t('auth.help')}</Link>
      </p>
    </div>
  );
}
