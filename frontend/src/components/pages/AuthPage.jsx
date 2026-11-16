"use client";
import { useState, useEffect, useRef, forwardRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';;
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowRight, User, Mail, Lock, X } from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import useAuthStore from '@/store/useAuthStore';
import Logo from '@/components/ui/Logo';
import { useSiteImages } from '@/lib/siteImages';
import ForgotPasswordPanel from '@/components/auth/ForgotPasswordPanel';

const GoogleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

/* ─── Floating Label Input ─── */
const FloatingInput = forwardRef(function FloatingInput({ id, name, type = 'text', label, icon: Icon, value, onChange, autoComplete, isPassword, showPw, togglePw, error }, ref) {
  const [focused, setFocused] = useState(false);
  const isActive = focused || value;

  return (
    <div className="relative group">
      {/* Icon */}
      <div className={`absolute left-0 top-1/2 -translate-y-1/2 transition-colors duration-300 ${error ? 'text-red-500' : isActive ? 'text-[#111]' : 'text-[#BBBBBB]'}`}>
        <Icon size={16} strokeWidth={1.5} />
      </div>

      {/* Input */}
      <input
        ref={ref}
        id={id}
        name={name}
        type={isPassword ? (showPw ? 'text' : 'password') : type}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={`w-full bg-transparent pl-8 pr-10 py-4 text-[13px] border-b outline-none transition-all duration-300 peer ${error ? 'border-red-500 text-red-500 focus:border-red-600' : 'text-[#111] border-[#E5E5E5] focus:border-[#111]'}`}
        placeholder=" "
      />

      {/* Floating Label */}
      <label
        htmlFor={id}
        className={`absolute left-8 transition-all duration-300 pointer-events-none
          ${error ? 'text-red-500' : ''}
          ${isActive
            ? '-top-1 text-[9px] uppercase tracking-normal font-medium ' + (error ? 'text-red-500' : 'text-[#111]')
            : 'top-1/2 -translate-y-1/2 text-[13px] ' + (error ? 'text-red-500' : 'text-[#BBBBBB]')
          }`}
      >
        {label}
      </label>

      {/* Animated underline */}
      <div className={`absolute bottom-0 left-0 h-[1.5px] bg-[#111] transition-all duration-500 ease-out ${focused ? 'w-full' : 'w-0'}`} />

      {/* Password toggle */}
      {isPassword && (
        <button
          type="button"
          onClick={togglePw}
          className={`absolute right-0 top-1/2 -translate-y-1/2 p-1.5 transition-colors duration-200 ${error ? 'text-red-500 hover:text-red-600' : 'text-[#BBBBBB] hover:text-[#111]'}`}
          tabIndex={-1}
        >
          {showPw ? <EyeOff size={15} strokeWidth={1.5} /> : <Eye size={15} strokeWidth={1.5} />}
        </button>
      )}
    </div>
  );
});

/* ─── Auth Page ─── */

/** Chữ hiển thị trên trang đăng nhập / đăng ký (tiếng Việt). */
const DICT = {
  vi: {
    titleLogin: 'Đăng nhập — MAMAIS01',
    titleRegister: 'Đăng ký — MAMAIS01',
    welcomeBack: 'Chào mừng trở lại',
    createAccount: 'Tạo tài khoản',
    enterDetails: 'Vui lòng nhập thông tin để đăng nhập.',
    fillForm: 'Điền vào biểu mẫu dưới đây để tạo tài khoản.',
    signIn: 'Đăng Nhập',
    signUp: 'Đăng Ký',
    emailLabel: 'ĐỊA CHỈ EMAIL',
    passwordLabel: 'MẬT KHẨU',
    confirmPasswordLabel: 'XÁC NHẬN MẬT KHẨU',
    fullNameLabel: 'HỌ VÀ TÊN',
    forgotPassword: 'Quên mật khẩu?',
    signInBtn: 'ĐĂNG NHẬP',
    signUpBtn: 'TẠO TÀI KHOẢN',
    terms1: 'Bằng việc tạo tài khoản, bạn đồng ý với',
    terms2: 'Điều khoản Dịch vụ',
    terms3: 'và',
    terms4: 'Chính sách Bảo mật',
    googleSignIn: 'Tiếp tục với Google',
    signingIn: 'ĐANG ĐĂNG NHẬP...',
    creating: 'ĐANG TẠO...',
    backToHome: 'Về trang chủ',
    noAccount: "Chưa có tài khoản?",
    hasAccount: "Đã có tài khoản?",
    signUpLink: "Đăng ký ngay",
    signInLink: "Đăng nhập",
  }
};


const subscribeResize = (onChange) => {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
};

/**
 * Một nửa ảnh banner. Hai nửa ghép lại thành ảnh trọn vẹn; khi mở form, mỗi nửa trượt ra 1 bên như cánh cửa.
 * Ảnh rộng gấp đôi nửa khung, neo vào mép ngoài → nửa trái hiện phần trái, nửa phải hiện phần phải của cùng 1 ảnh.
 */
const BannerHalf = ({ side, offset, transition }) => {
  const img = useSiteImages(); // ảnh nền do admin thay ở trang "Hình ảnh website"
  return (
  <motion.div
    aria-hidden="true"
    className={`absolute top-0 bottom-0 w-1/2 overflow-hidden z-10 ${side === 'left' ? 'left-0' : 'right-0'}`}
    initial={false}
    animate={{ x: side === 'left' ? `-${offset}vw` : `${offset}vw` }}
    transition={transition}
  >
    <img
      src={img('auth.banner')}
      alt=""
      className={`absolute top-0 h-full w-[200%] max-w-none object-cover ${side === 'left' ? 'left-0' : 'right-0'}`}
    />
    <div className="absolute inset-0 bg-black/55" />
  </motion.div>
  );
};

const AuthPage = () => {
  const [tab, setTab] = useState('login');
  const [forgotOpen, setForgotOpen] = useState(false); // màn "Quên mật khẩu" (2 bước) thay cho form đăng nhập
  const t = DICT.vi;
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const passwordRef = useRef(null);
  const { login, register, googleLogin, isLoading, token } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get('from') || '/';
  // Đăng nhập xong: admin vào thẳng Dashboard (không xem / đặt hàng); khách quay lại trang đang xem
  const afterLogin = () => (useAuthStore.getState().user?.role === 'admin' ? '/admin' : from);

  // Ban đầu là banner toàn màn hình; bấm "Đăng nhập / Đăng ký" thì banner tách đôi, form hiện ở giữa.
  // Bị chuyển tới từ trang cần đăng nhập (?from=...) thì mở form luôn, không bắt khách bấm thêm.
  const [opened, setOpened] = useState(() => searchParams.has('from'));
  const reduceMotion = useReducedMotion();
  const viewportWidth = useSyncExternalStore(subscribeResize, () => window.innerWidth, () => 1280);
  // Màn hình rộng: mỗi nửa ảnh còn 28% hai bên, form ở giữa 44%. Màn hình hẹp: 2 nửa trượt hẳn ra ngoài.
  const bannerOffset = opened ? (viewportWidth >= 1024 ? 22 : 50) : 0;
  const doorTransition = reduceMotion ? { duration: 0 } : { duration: 0.9, ease: [0.76, 0, 0.24, 1] };

  const openForm = (nextTab) => {
    setTab(nextTab);
    setErrorMsg('');
    setOpened(true);
  };

  useEffect(() => {
    if (!opened) return;
    const onKey = (e) => { if (e.key === 'Escape') setOpened(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [opened]);

  useEffect(() => {
    document.title = tab === 'login' ? t.titleLogin : t.titleRegister;
    if (token) router.replace(useAuthStore.getState().user?.role === 'admin' ? '/admin' : from);
  }, [token, router, tab, from]);

  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      const result = await googleLogin(tokenResponse.access_token);
      if (result.success) {
        toast.success('Google login successful!');
        router.replace(afterLogin());
      } else {
        setErrorMsg(result.message || 'Google login failed');
      }
    },
    onError: () => {
      setErrorMsg('Google login failed');
    },
  });

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.email || !form.password) { setErrorMsg('Please fill in all fields'); return; }
    const result = await login({ email: form.email, password: form.password });
    if (result.success) {
      toast.success('Login successful!');
      router.replace(afterLogin());
    } else {
      setErrorMsg(result.message || 'Invalid email or password');
      if (passwordRef.current) {
        passwordRef.current.focus();
        passwordRef.current.select();
      }
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.name || !form.email || !form.password) { setErrorMsg('Please fill in all fields'); return; }
    if (form.password !== form.confirmPassword) { setErrorMsg('Passwords do not match'); return; }
    if (form.password.length < 6) { setErrorMsg('Password must be at least 6 characters'); return; }
    const result = await register({ name: form.name, email: form.email, password: form.password });
    if (result.success) {
      toast.success('Registration successful!');
      setTab('login');
      setForm((f) => ({ ...f, password: '', confirmPassword: '' }));
    } else {
      setErrorMsg(result.message || 'Registration failed');
    }
  };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-white">

      {/* ─── Lớp dưới: form, lộ ra ở giữa khi 2 nửa banner tách ra ─── */}
      <motion.div
        className="absolute inset-0 overflow-y-auto"
        initial={false}
        animate={{ opacity: opened ? 1 : 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.45, delay: opened ? 0.45 : 0 }}
        style={{ pointerEvents: opened ? 'auto' : 'none' }}
        aria-hidden={!opened}
        inert={!opened ? true : undefined}
      >
        {/* my-auto: form ngắn thì nằm giữa, form dài (Đăng ký) thì bắt đầu từ trên, không bị cắt dưới thanh menu */}
        <div className="min-h-full flex justify-center px-6 sm:px-10 py-10">
          <div className="relative w-full max-w-[380px] my-auto">
            <Link href="/" aria-label="Về trang chủ MAMAIS01" className="inline-block mb-8 lg:mb-10">
              <Logo variant="dark" size="md" />
            </Link>
            <button
              type="button"
              onClick={() => setOpened(false)}
              aria-label="Đóng"
              className="absolute top-1 right-0 p-1 text-[#BBBBBB] hover:text-[#111] transition-colors"
            >
              <X size={18} strokeWidth={1.5} />
            </button>


            {forgotOpen ? (
              <ForgotPasswordPanel
                initialEmail={form.email}
                onBack={() => setForgotOpen(false)}
                onDone={(data) => {
                  // Đặt lại mật khẩu xong → đăng nhập luôn
                  useAuthStore.setState({ token: data.token, user: data.user });
                  useAuthStore.getState().loadProfile(); // hồ sơ đầy đủ (địa chỉ đã lưu…)
                  toast.success('Đã đặt lại mật khẩu');
                  router.replace(afterLogin());
                }}
              />
            ) : (
            <>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mb-6 lg:mb-10"
            >
              <h2 className="text-xl lg:text-2xl font-bold text-[#111] tracking-tight mb-1 lg:mb-2" style={{ fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif" }}>
                {tab === 'login' ? t.welcomeBack : t.createAccount}
              </h2>
              <p className="text-[#888888] text-[13px] mb-8">
                {tab === 'login' ? t.enterDetails : t.fillForm}
              </p>
            </motion.div>

            {errorMsg && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 p-3 bg-red-50 text-red-500 text-xs text-center border border-red-100 rounded">
                {errorMsg}
              </motion.div>
            )}

            {/* Tab switcher */}
            <div className="relative flex mb-10">
              {[
                { key: 'login', label: t.signIn },
                { key: 'register', label: t.signUp },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => { setTab(t.key); setErrorMsg(''); }}
                  className={`relative flex-1 pb-3 text-[11px] uppercase tracking-normal transition-colors duration-300 ${tab === t.key
                      ? 'text-[#111] font-semibold'
                      : 'text-[#BBBBBB] hover:text-[#888]'
                    }`}
                >
                  {t.label}
                  {tab === t.key && (
                    <motion.div
                      layoutId="activeTab"
                      className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#111]"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                </button>
              ))}
              <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-[#F0F0F0]" />
            </div>

            {/* Forms */}
            <AnimatePresence mode="wait">
              {tab === 'login' ? (
                <motion.form
                  key="login"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  onSubmit={handleLogin}
                  className="space-y-6"
                >
                  <FloatingInput
                    id="email"
                    name="email"
                    type="email"
                    label={t.emailLabel}
                    icon={Mail}
                    value={form.email}
                    onChange={(e) => { handleChange(e); setErrorMsg(''); }}
                    error={!!errorMsg && tab === 'login'}
                    autoComplete="email"
                  />
                  <FloatingInput
                    id="password"
                    name="password"
                    label={t.passwordLabel}
                    icon={Lock}
                    value={form.password}
                    onChange={(e) => { handleChange(e); setErrorMsg(''); }}
                    isPassword
                    showPw={showPassword}
                    togglePw={() => setShowPassword(!showPassword)}
                    error={!!errorMsg && tab === 'login'}
                    ref={passwordRef}
                    autoComplete="current-password"
                  />

                  {/* Forgot password */}
                  <div className="flex justify-end pt-1">
                    <button type="button" onClick={() => { setErrorMsg(''); setForgotOpen(true); }} className="text-xs text-[#6B6B6B] underline underline-offset-2 hover:text-[#111] transition-colors duration-200">
                      {t.forgotPassword}
                    </button>
                  </div>

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="group relative w-full h-[52px] bg-[#111] text-white overflow-hidden transition-all duration-300 hover:bg-[#222] disabled:opacity-50"
                  >
                    <span className="relative z-10 flex items-center justify-center gap-2 text-[11px] uppercase tracking-normal font-medium">
                      {isLoading ? (
                        <span className="flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                          Processing
                        </span>
                      ) : (
                        <>
                          {t.signInBtn}
                          <ArrowRight size={14} strokeWidth={1.5} className="transition-transform duration-300 group-hover:translate-x-1" />
                        </>
                      )}
                    </span>
                  </button>

                  {/* Divider */}
                  <div className="flex items-center gap-4 py-2">
                    <div className="flex-1 h-[1px] bg-[#F0F0F0]" />
                    <span className="text-[10px] text-[#CCC] uppercase tracking-normal">or</span>
                    <div className="flex-1 h-[1px] bg-[#F0F0F0]" />
                  </div>

                  {/* Google Button */}
                  <button
                    type="button"
                    onClick={() => handleGoogleLogin()}
                    className="w-full h-[52px] bg-white text-[#111] flex items-center justify-center gap-2 transition-colors duration-150 hover:bg-[#FAFAFA] rounded-none"
                    style={{ border: '1px solid #E5E5E5' }}
                  >
                    <GoogleIcon />
                    <span className="text-[11px] uppercase tracking-normal font-medium text-[#111]">SIGN IN WITH GOOGLE</span>
                  </button>

                  {/* Switch to register */}
                  <p className="text-center text-xs text-[#6B6B6B]">
                    {t.noAccount}{' '}
                    <button
                      type="button"
                      onClick={() => { setTab('register'); setErrorMsg(''); }}
                      className="text-[#111] underline underline-offset-2 hover:text-[#000] transition-all"
                    >
                      {t.signUpLink}
                    </button>
                  </p>
                </motion.form>
              ) : (
                <motion.form
                  key="register"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  onSubmit={handleRegister}
                  className="space-y-5"
                >
                  <FloatingInput
                    id="register-name"
                    name="name"
                    label={t.fullNameLabel}
                    icon={User}
                    value={form.name}
                    onChange={(e) => { handleChange(e); setErrorMsg(''); }}
                    autoComplete="name"
                  />
                  <FloatingInput
                    id="register-email"
                    name="email"
                    type="email"
                    label={t.emailLabel}
                    icon={Mail}
                    value={form.email}
                    onChange={(e) => { handleChange(e); setErrorMsg(''); }}
                    autoComplete="email"
                  />
                  <FloatingInput
                    id="register-password"
                    name="password"
                    label={t.passwordLabel}
                    icon={Lock}
                    value={form.password}
                    onChange={(e) => { handleChange(e); setErrorMsg(''); }}
                    autoComplete="new-password"
                    isPassword
                    showPw={showPassword}
                    togglePw={() => setShowPassword(!showPassword)}
                  />
                  <FloatingInput
                    id="register-confirm-password"
                    name="confirmPassword"
                    label={t.confirmPasswordLabel}
                    icon={Lock}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    autoComplete="new-password"
                    isPassword
                    showPw={showConfirmPassword}
                    togglePw={() => setShowConfirmPassword(!showConfirmPassword)}
                  />

                  {/* Submit */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="group relative w-full h-[52px] bg-[#111] text-white overflow-hidden transition-all duration-300 hover:bg-[#222] disabled:opacity-50"
                    >
                      <span className="relative z-10 flex items-center justify-center gap-2 text-[11px] uppercase tracking-normal font-medium">
                        {isLoading ? (
                          <span className="flex items-center gap-2">
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                            Processing
                          </span>
                        ) : (
                          <>
                            {t.signUpBtn}
                            <ArrowRight size={14} strokeWidth={1.5} className="transition-transform duration-300 group-hover:translate-x-1" />
                          </>
                        )}
                      </span>
                    </button>
                  </div>

                  {/* Terms */}
                  <p className="text-center text-[11px] text-[#BBB] leading-relaxed">
                    {t.terms1}{' '}
                    <button type="button" className="text-[#888] underline underline-offset-2 hover:text-[#111] transition-colors">{t.terms2}</button>
                    {' '}{t.terms3}{' '}
                    <button type="button" className="text-[#888] underline underline-offset-2 hover:text-[#111] transition-colors">{t.terms4}</button>
                  </p>

                  {/* Divider */}
                  <div className="flex items-center gap-4 py-2">
                    <div className="flex-1 h-[1px] bg-[#F0F0F0]" />
                    <span className="text-[10px] text-[#CCC] uppercase tracking-normal">or</span>
                    <div className="flex-1 h-[1px] bg-[#F0F0F0]" />
                  </div>

                  {/* Google Button */}
                  <button
                    type="button"
                    onClick={() => handleGoogleLogin()}
                    className="w-full h-[52px] bg-white text-[#111] flex items-center justify-center gap-2 transition-colors duration-150 hover:bg-[#FAFAFA] rounded-none"
                    style={{ border: '1px solid #E5E5E5' }}
                  >
                    <GoogleIcon />
                    <span className="text-[11px] uppercase tracking-normal font-medium text-[#111]">SIGN IN WITH GOOGLE</span>
                  </button>

                  {/* Switch to login */}
                  <p className="text-center text-xs text-[#6B6B6B]">
                    {t.hasAccount}{' '}
                    <button
                      type="button"
                      onClick={() => { setTab('login'); setErrorMsg(''); }}
                      className="text-[#111] underline underline-offset-2 hover:text-[#000] transition-all"
                    >
                      {t.signInLink}
                    </button>
                  </p>
                </motion.form>
              )}
            </AnimatePresence>
            </>
            )}
          </div>
        </div>
      </motion.div>

      {/* ─── Lớp trên: 2 nửa ảnh banner (ban đầu ghép thành 1 ảnh toàn màn hình) ─── */}
      <BannerHalf side="left" offset={bannerOffset} transition={doorTransition} />
      <BannerHalf side="right" offset={bannerOffset} transition={doorTransition} />

      {/* ─── Góc trên: logo về trang chủ + link quay lại cửa hàng (trên ảnh banner, chữ trắng).
          Khi đã mở form thì ẩn — form có logo riêng ở đầu (tránh 2 logo). ─── */}
      <div className={`absolute top-0 inset-x-0 z-30 items-center justify-between px-6 sm:px-10 py-6 pointer-events-none ${opened ? 'hidden' : 'flex'}`}>
        <Link href="/" aria-label="Về trang chủ MAMAIS01" className="pointer-events-auto">
          <Logo variant="light" size="md" />
        </Link>
        {/* "SHOP" cùng kiểu chữ với logo: Helvetica đậm, chữ khít, ánh kim trắng */}
        <Link
          href="/shop"
          className="pointer-events-auto text-xl md:text-2xl font-black uppercase text-transparent bg-clip-text bg-gradient-to-b from-white via-[#e0e0e0] to-[#b0b0b0] opacity-90 hover:opacity-100 transition-opacity"
          style={{ fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", letterSpacing: '-0.04em', filter: 'drop-shadow(0px 2px 4px rgba(0,0,0,0.15))' }}
        >
          SHOP
        </Link>
      </div>

      {/* ─── Chữ giữa màn hình: bấm để mở form ─── */}
      <AnimatePresence>
        {!opened && (
          <motion.div
            key="intro"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center text-white"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: reduceMotion ? 0 : 0.25 } }}
            transition={{ duration: reduceMotion ? 0 : 0.6, delay: reduceMotion ? 0 : 0.15 }}
          >
            {/* 1 chữ ENTER trắng trong suốt (ảnh lộ qua nét chữ) — khớp hiệu ứng "cửa mở"; trong form đã có tab Đăng nhập / Đăng ký.
                Rê chuột: chữ rõ hẳn. Bấm: mở form ở tab Đăng nhập. */}
            <button
              type="button"
              onClick={() => openForm('login')}
              aria-label="Đăng nhập hoặc đăng ký"
              className="uppercase text-[44px] sm:text-7xl lg:text-9xl font-black tracking-tight leading-none whitespace-nowrap text-white/65 transition-colors duration-500 hover:text-white focus-visible:text-white focus:outline-none"
            >
              Enter
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AuthPage;
