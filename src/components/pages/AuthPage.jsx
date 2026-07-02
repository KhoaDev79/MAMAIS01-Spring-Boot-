"use client";
import { useState, useEffect, useRef, forwardRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';;
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowRight, User, Mail, Lock } from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import useAuthStore from '@/store/useAuthStore';
import Logo from '@/components/ui/Logo';

const GoogleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

/* ─── Floating Label Input ─── */
const FloatingInput = forwardRef(({ id, name, type = 'text', label, icon: Icon, value, onChange, autoComplete, isPassword, showPw, togglePw, error }, ref) => {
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
            ? '-top-1 text-[9px] uppercase tracking-[0.2em] font-medium ' + (error ? 'text-red-500' : 'text-[#111]')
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
const AuthPage = () => {
  const [tab, setTab] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const passwordRef = useRef(null);
  const { login, register, googleLogin, isLoading, token } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get('from') || '/';

  useEffect(() => {
    document.title = tab === 'login' ? 'Login — MAMAIS01' : 'Sign Up — MAMAIS01';
    if (token) router.replace(from);
  }, [token, router, tab, from]);

  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      const result = await googleLogin(tokenResponse.access_token);
      if (result.success) {
        toast.success('Đăng nhập Google thành công!');
        router.replace(from);
      } else {
        setErrorMsg(result.message || 'Đăng nhập Google thất bại');
      }
    },
    onError: () => {
      setErrorMsg('Đăng nhập Google thất bại');
    },
  });

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.email || !form.password) { setErrorMsg('Vui lòng điền đầy đủ thông tin'); return; }
    const result = await login({ email: form.email, password: form.password });
    if (result.success) {
      toast.success('Đăng nhập thành công!');
      router.replace(from);
    } else {
      setErrorMsg(result.message || 'Sai email hoặc mật khẩu');
      if (passwordRef.current) {
        passwordRef.current.focus();
        passwordRef.current.select();
      }
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.name || !form.email || !form.password) { setErrorMsg('Vui lòng điền đầy đủ thông tin'); return; }
    if (form.password !== form.confirmPassword) { setErrorMsg('Mật khẩu không khớp'); return; }
    if (form.password.length < 6) { setErrorMsg('Mật khẩu phải từ 6 ký tự trở lên'); return; }
    const result = await register({ name: form.name, email: form.email, password: form.password });
    if (result.success) {
      toast.success('Đăng ký thành công!');
      setTab('login');
      setForm((f) => ({ ...f, password: '', confirmPassword: '' }));
    } else {
      setErrorMsg(result.message || 'Đăng ký thất bại');
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">

      {/* ─── Left Panel — Editorial Visual ─── */ }
      <div className="relative w-full lg:w-[55%] min-h-[28vh] lg:min-h-screen overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="https://res.cloudinary.com/bziesgty/image/upload/v1782905305/SSMA-FADED-LOGO-T-SHIRT-WHITE-6_whgzi9.jpg"
            alt="Fashion Editorial"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/60 to-black/40" />
        </div>

        <div className="relative z-10 flex flex-col justify-end lg:justify-between h-full p-6 pb-8 sm:p-12 lg:p-16 pt-20 sm:pt-28 lg:pt-28">
          <div className="hidden lg:block">
            <Link href="/">
              <Logo variant="light" size="md" />
            </Link>
          </div>

          <div className="flex-1 flex flex-col justify-center max-w-md pt-6 lg:pt-0">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="text-left"
            >
              <p className="text-[9px] sm:text-[11px] uppercase tracking-[0.4em] text-white/50 mb-2 sm:mb-6">
                Welcome to
              </p>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white uppercase leading-[1.1] tracking-tight mb-2 sm:mb-6" style={{ fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif" }}>
                The world
                <br />
                of <span className="italic font-light">modern</span>
                <br />
                fashion
              </h1>
              <p className="hidden sm:block text-[11px] sm:text-xs text-white/40 uppercase tracking-[0.2em] leading-relaxed max-w-[280px] mx-auto lg:mx-0">
                Discover curated collections that define your style identity.
              </p>
            </motion.div>
          </div>

          <div className="hidden lg:flex items-center gap-6 text-white/25 text-[10px] uppercase tracking-[0.3em]">
            <span>EST. 2026</span>
            <span className="w-8 h-[1px] bg-white/20" />
            <span>Fashion & Lifestyle</span>
          </div>
        </div>
      </div>

      {/* ─── Right Panel — Form ─── */}
      <div className="w-full lg:w-[45%] flex items-start lg:items-center justify-center px-6 sm:px-12 lg:px-16 py-8 lg:py-0">
        <div className="w-full max-w-[380px]">

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mb-6 lg:mb-10"
          >
            <h2 className="text-xl lg:text-2xl font-bold text-[#111] tracking-tight mb-1 lg:mb-2" style={{ fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif" }}>
              {tab === 'login' ? 'Welcome back' : 'Create account'}
            </h2>
            <p className="text-[#888888] text-[13px] mb-8">
              {tab === 'login' ? 'Please enter your details to sign in.' : 'Fill in the form below to create your account.'}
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
              { key: 'login', label: 'Sign In' },
              { key: 'register', label: 'Sign Up' },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => { setTab(t.key); setErrorMsg(''); }}
                className={`relative flex-1 pb-3 text-[11px] uppercase tracking-[0.2em] transition-colors duration-300 ${
                  tab === t.key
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
                  label="EMAIL ADDRESS"
                  icon={Mail}
                  value={form.email}
                  onChange={(e) => { handleChange(e); setErrorMsg(''); }}
                  error={!!errorMsg && tab === 'login'}
                  autoComplete="email"
                />
                <FloatingInput
                  id="password"
                  name="password"
                  label="PASSWORD"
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
                  <button type="button" className="text-xs text-[#6B6B6B] underline underline-offset-2 hover:text-[#111] transition-colors duration-200">
                    Forgot password?
                  </button>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="group relative w-full h-[52px] bg-[#111] text-white overflow-hidden transition-all duration-300 hover:bg-[#222] disabled:opacity-50"
                >
                  <span className="relative z-10 flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.2em] font-medium">
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                        Processing
                      </span>
                    ) : (
                      <>
                        Sign In
                        <ArrowRight size={14} strokeWidth={1.5} className="transition-transform duration-300 group-hover:translate-x-1" />
                      </>
                    )}
                  </span>
                </button>

                {/* Divider */}
                <div className="flex items-center gap-4 py-2">
                  <div className="flex-1 h-[1px] bg-[#F0F0F0]" />
                  <span className="text-[10px] text-[#CCC] uppercase tracking-[0.15em]">or</span>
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
                  <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#111]">ĐĂNG NHẬP VỚI GOOGLE</span>
                </button>

                {/* Switch to register */}
                <p className="text-center text-xs text-[#6B6B6B]">
                  Chưa có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => { setTab('register'); setErrorMsg(''); }}
                    className="text-[#111] underline underline-offset-2 hover:text-[#000] transition-all"
                  >
                    Đăng ký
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
                  label="Full Name"
                  icon={User}
                  value={form.name}
                  onChange={(e) => { handleChange(e); setErrorMsg(''); }}
                  autoComplete="name"
                />
                <FloatingInput
                  id="register-email"
                  name="email"
                  type="email"
                  label="Email Address"
                  icon={Mail}
                  value={form.email}
                  onChange={(e) => { handleChange(e); setErrorMsg(''); }}
                  autoComplete="email"
                />
                <FloatingInput
                  id="register-password"
                  name="password"
                  label="Password"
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
                  label="Confirm Password"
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
                    <span className="relative z-10 flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.2em] font-medium">
                      {isLoading ? (
                        <span className="flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                          Processing
                        </span>
                      ) : (
                        <>
                          Create Account
                          <ArrowRight size={14} strokeWidth={1.5} className="transition-transform duration-300 group-hover:translate-x-1" />
                        </>
                      )}
                    </span>
                  </button>
                </div>

                {/* Terms */}
                <p className="text-center text-[11px] text-[#BBB] leading-relaxed">
                  By creating an account, you agree to our{' '}
                  <button type="button" className="text-[#888] underline underline-offset-2 hover:text-[#111] transition-colors">Terms</button>
                  {' '}&{' '}
                  <button type="button" className="text-[#888] underline underline-offset-2 hover:text-[#111] transition-colors">Privacy</button>
                </p>

                {/* Divider */}
                <div className="flex items-center gap-4 py-2">
                  <div className="flex-1 h-[1px] bg-[#F0F0F0]" />
                  <span className="text-[10px] text-[#CCC] uppercase tracking-[0.15em]">or</span>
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
                  <span className="text-[11px] uppercase tracking-[0.2em] font-medium text-[#111]">ĐĂNG NHẬP VỚI GOOGLE</span>
                </button>

                {/* Switch to login */}
                <p className="text-center text-xs text-[#6B6B6B]">
                  Đã có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => setTab('login')}
                    className="text-[#111] underline underline-offset-2 hover:text-[#000] transition-all"
                  >
                    Đăng nhập
                  </button>
                </p>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
