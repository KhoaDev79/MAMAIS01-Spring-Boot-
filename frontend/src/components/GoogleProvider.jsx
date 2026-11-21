"use client";
import { useEffect, useRef, useState } from 'react';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';

/**
 * Client ID OAuth "Web application" của shop — lấy từ biến môi trường (mỗi môi trường dev / production một giá trị),
 * KHÔNG viết cứng trong code. Phải trùng GOOGLE_CLIENT_ID của backend (backend chỉ nhận ID token có aud = Client ID này).
 * Client ID là thông tin công khai (luôn có trong trang web); bí mật thật sự là KHÔNG có — luồng ID token không cần Client Secret.
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

/** Đăng nhập Google có được cấu hình cho môi trường này không (không có → ẩn nút, các cách đăng nhập khác vẫn dùng). */
export const GOOGLE_ENABLED = CLIENT_ID.length > 0;

export default function GoogleProvider({ children }) {
  if (!GOOGLE_ENABLED) return children;
  return <GoogleOAuthProvider clientId={CLIENT_ID}>{children}</GoogleOAuthProvider>;
}

/**
 * Nút "Sign in with Google" chính thức (Google Identity Services) — trả về ID token (JWT Google ký) qua onCredential;
 * backend xác minh chữ ký + aud + hạn dùng bằng thư viện của Google. Nút tự co theo bề rộng khung (Google giới hạn 200–400px).
 */
export function GoogleSignInButton({ onCredential, onError, locale }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setWidth(Math.max(200, Math.min(400, Math.floor(el.clientWidth))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!GOOGLE_ENABLED) return null;
  return (
    <div ref={box} className="w-full flex justify-center min-h-[44px]">
      {width > 0 && (
        <GoogleLogin
          onSuccess={(res) => (res?.credential ? onCredential(res.credential) : onError?.())}
          onError={() => onError?.()}
          theme="outline"
          size="large"
          shape="rectangular"
          text="continue_with"
          logo_alignment="center"
          width={String(width)}
          locale={locale}
          useOneTap={false}
        />
      )}
    </div>
  );
}
