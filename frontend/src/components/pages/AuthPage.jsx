"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { GoogleSignInButton } from '@/components/GoogleProvider';
import useAuthStore from '@/store/useAuthStore';
import Logo from '@/components/ui/Logo';
import { useSiteImages } from '@/lib/siteImages';
import ForgotPasswordPanel from '@/components/auth/ForgotPasswordPanel';
import EmailCodeLogin, { authUi } from '@/components/auth/EmailCodeLogin';
import SiteImage from '@/components/ui/SiteImage';
import FieldError from '@/components/ui/FieldError';
import useFieldErrors from '@/hooks/useFieldErrors';

/**
 * Trang đăng nhập — bố cục chia đôi: trái nền trắng (logo lớn + form tối giản), phải ảnh lớn trọn chiều cao
 * (ảnh "Ảnh nền trang đăng nhập", admin đổi ở Product Grid). Điện thoại: chỉ còn cột trái.
 *
 * Màn hình: 'code' = cách chính (email + mã 6 số, Google) · 'password' = email + mật khẩu (tài khoản cũ, admin)
 * · 'forgot' = quên mật khẩu. Không có form đăng ký riêng: email mới tự tạo tài khoản khi nhập đúng mã.
 */
const AuthPage = () => {
  const { t } = useT();
  const img = useSiteImages();
  const [view, setView] = useState('code');
  // hành động quay lại của bước hiện tại trong EmailCodeLogin (null = không có) → mũi tên ở góc trên logo
  const [back, setBack] = useState(null);
  const onBackChange = useCallback((fn) => setBack(() => fn), []);
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fe = useFieldErrors('pw'); // form mật khẩu: lỗi từng ô (email / mật khẩu trống, email sai định dạng)
  const { login, googleLogin, isLoading, token } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  // Chỉ quay về trang NỘI BỘ: chặn ?from=//evil.com, /\evil.com, https://…, javascript:… (open redirect)
  const rawFrom = searchParams.get('from');
  const from = rawFrom && /^\/(?![\/\\])/.test(rawFrom) ? rawFrom : '/';
  // Đăng nhập xong: admin vào thẳng Dashboard; khách quay lại trang đang xem
  const afterLogin = () => (useAuthStore.getState().user?.role === 'admin' ? '/admin' : from);

  useEffect(() => {
    document.title = `${t('meta.signIn')} — MAMAÉ Atelier`;
    if (token) router.replace(useAuthStore.getState().user?.role === 'admin' ? '/admin' : from);
  }, [token, router, from, t]);

  /** Đăng nhập xong bằng mã email / đặt lại mật khẩu: lưu phiên, tải hồ sơ đầy đủ, chuyển trang. */
  const finishLogin = (data, message) => {
    useAuthStore.setState({ token: data.token, user: data.user });
    useAuthStore.getState().loadProfile(); // hồ sơ đầy đủ (địa chỉ đã lưu…)
    toast.success(message);
    router.replace(afterLogin());
  };

  /** Popup Google trả mã dùng 1 lần → backend đổi lấy ID token, xác minh → lưu / liên kết tài khoản → JWT của shop. */
  const handleGoogleCode = async (code) => {
    setErrorMsg('');
    const result = await googleLogin(code);
    if (result.success) {
      toast.success(t('auth.loginOk'));
      router.replace(afterLogin());
    } else {
      setErrorMsg(result.message || t('auth.googleFail'));
    }
  };
  const googleButton = (
    <GoogleSignInButton
      onCode={handleGoogleCode}
      onError={() => setErrorMsg(t('auth.googleFail'))}
      className={authUi.outline}
      label={t('auth.google')}
    />
  );

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!fe.show({
      email: !form.email.trim() ? t('auth.needEmailPw') : /^\S+@\S+\.\S+$/.test(form.email.trim()) ? '' : t('auth.invalidEmail'),
      password: form.password ? '' : t('auth.needEmailPw'),
    })) return;
    const result = await login({ email: form.email, password: form.password });
    if (result.success) {
      toast.success(t('auth.loginOk'));
      router.replace(afterLogin());
    } else {
      setErrorMsg(result.message === 'Invalid email or password' || !result.message ? t('auth.wrongPw') : result.message);
      // Sai email / mật khẩu: không nói ô nào sai (tránh dò tài khoản) → focus lại ô mật khẩu để nhập lại
      setForm((f) => ({ ...f, password: '' }));
      requestAnimationFrame(() => document.getElementById(fe.idOf('password'))?.focus());
    }
  };

  const setField = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setErrorMsg(''); fe.clear(key); };

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-2">
      {/* ─── Cột trái: logo lớn + form ─── */}
      <div className="flex flex-col px-6 sm:px-12 lg:px-[9.5%] pt-8 lg:pt-10 pb-12">
        {view === 'code' && back && (
          <button type="button" onClick={back} aria-label={t('auth.back')}
            className="-ml-2 mb-3 w-fit p-2 lg:ml-[max(-0.5rem,calc((100%_-_552px)/2_-_0.5rem))] text-[#111] transition-opacity hover:opacity-60">
            <ArrowLeft size={22} strokeWidth={1.5} />
          </button>
        )}
        {/* Logo căn giữa theo khối form (cùng bề rộng tối đa 552px) → thẳng trục với ô email và các nút; cách mép trên 1 đoạn */}
        <div className="w-full max-w-[552px] lg:mx-auto flex justify-center mt-10 sm:mt-14 lg:mt-[7vh]">
          <Link href="/" aria-label={t('auth.homeAria')} className="flex w-fit">
            <Logo variant="dark" size="hero" />
          </Link>
        </div>

        <div className="w-full max-w-[552px] lg:mx-auto mt-14 lg:mt-auto lg:mb-auto lg:pt-16">
          {view === 'forgot' ? (
            <ForgotPasswordPanel
              initialEmail={form.email}
              onBack={() => setView('password')}
              onDone={(data) => finishLogin(data, t('auth.resetOk'))}
            />
          ) : view === 'password' ? (
            <form onSubmit={handleLogin} noValidate>
              <button type="button" onClick={() => { setErrorMsg(''); fe.reset(); setView('code'); }} className={authUi.back}>
                <ArrowLeft size={14} strokeWidth={1.5} /> {t('auth.passwordless')}
              </button>
              <h1 className={authUi.title}>{t('auth.pwTitle')}</h1>

              {errorMsg && <div role="alert" className={authUi.error}>{errorMsg}</div>}

              <label htmlFor={fe.idOf('email')} className="sr-only">Email</label>
              <input {...fe.field('email')} type="email" autoComplete="email" placeholder="EMAIL" value={form.email}
                onChange={setField('email')} className={authUi.input} />
              <FieldError id={fe.errorId('email')}>{fe.errors.email}</FieldError>
              <div className="relative mt-6">
                <label htmlFor={fe.idOf('password')} className="sr-only">{t('auth.password')}</label>
                <input {...fe.field('password')} type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder={t('auth.passwordPh')}
                  value={form.password} onChange={setField('password')} className={`${authUi.input} pr-10`} />
                <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? t('auth.hidePw') : t('auth.showPw')}
                  className="absolute right-0 bottom-2 p-1.5 text-[#8A8A8A] hover:text-[#111]">
                  {showPassword ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
                </button>
              </div>
              <FieldError id={fe.errorId('password')}>{fe.errors.password}</FieldError>

              <button type="submit" disabled={isLoading} className={`${authUi.primary} mt-10`}>
                {isLoading ? t('auth.signingIn') : t('auth.signIn')}
              </button>
              <p className="mt-5">
                <button type="button" onClick={() => { setErrorMsg(''); setView('forgot'); }} className={authUi.link}>
                  {t('auth.forgotQ')}
                </button>
              </p>
            </form>
          ) : (
            <EmailCodeLogin
              initialEmail={form.email}
              googleError={errorMsg}
              googleButton={googleButton}
              onPassword={(email) => { setForm((f) => ({ ...f, email })); setErrorMsg(''); setView('password'); }}
              onDone={(data) => finishLogin(data, t('auth.loginOk'))}
              onBackChange={onBackChange}
            />
          )}
        </div>
      </div>

      {/* ─── Cột phải: ảnh lớn trọn chiều cao (ẩn trên điện thoại) ─── */}
      <div className="hidden lg:block relative min-h-screen">
        <SiteImage src={img('auth.banner')} alt="" aria-hidden="true" fill sizes="50vw" preload className="object-cover" />
      </div>
    </div>
  );
};

export default AuthPage;
