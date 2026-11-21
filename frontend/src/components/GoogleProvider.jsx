"use client";
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';

/**
 * Client ID OAuth "Web application" của shop — lấy từ biến môi trường (mỗi môi trường dev / production một giá trị),
 * KHÔNG viết cứng trong code. Phải trùng GOOGLE_CLIENT_ID của backend.
 * Client ID là thông tin công khai; Client Secret CHỈ nằm ở backend (GOOGLE_CLIENT_SECRET), không bao giờ ở trình duyệt.
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

/** Đăng nhập Google có được cấu hình cho môi trường này không (không có → ẩn nút, các cách đăng nhập khác vẫn dùng). */
export const GOOGLE_ENABLED = CLIENT_ID.length > 0;

export default function GoogleProvider({ children }) {
  if (!GOOGLE_ENABLED) return children;
  return <GoogleOAuthProvider clientId={CLIENT_ID}>{children}</GoogleOAuthProvider>;
}

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

/**
 * Nút "Tiếp tục với Google" theo giao diện của shop. Luồng Authorization Code (Google khuyến nghị cho nút tùy biến):
 * popup Google → trình duyệt nhận MÃ dùng 1 lần (onCode) → backend đổi mã lấy ID token bằng Client Secret rồi xác minh
 * chữ ký + aud. Trình duyệt không cầm token Google nào dùng lại được.
 */
function GoogleCodeButton({ onCode, onError, className, label }) {
  const start = useGoogleLogin({
    flow: 'auth-code',
    scope: 'openid email profile',
    onSuccess: ({ code }) => (code ? onCode(code) : onError?.()),
    onError: () => onError?.(),
    onNonOAuthError: (err) => { if (err?.type !== 'popup_closed') onError?.(); }, // khách tự đóng popup: không báo lỗi
  });
  return (
    <button type="button" onClick={() => start()} className={className}>
      <GoogleIcon /> {label}
    </button>
  );
}

/** Không cấu hình Client ID → không hiện nút (và không gọi hook của thư viện ngoài GoogleOAuthProvider). */
export function GoogleSignInButton(props) {
  return GOOGLE_ENABLED ? <GoogleCodeButton {...props} /> : null;
}
