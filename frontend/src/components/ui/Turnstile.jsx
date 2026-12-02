"use client";
import { useEffect, useImperativeHandle, useRef } from 'react';
import { useT } from '@/i18n/LanguageProvider';
import FieldError from '@/components/ui/FieldError';

/**
 * Cloudflare Turnstile: "xác minh bạn là người thật" (thay cho CAPTCHA chọn hình).
 *
 * Site Key là thông tin công khai, lấy từ biến môi trường (mỗi môi trường một giá trị). Để trống → không hiện widget,
 * form vẫn chạy (backend cũng tắt xác minh khi chưa có TURNSTILE_SECRET_KEY). Secret Key CHỈ ở backend.
 * Máy dev: dùng key test của Cloudflare 1x00000000000000000000AA (luôn qua) — xem .env.example.
 *
 * appearance 'always': luôn hiện khung xác minh (thường tự tick xong trong 1–2 giây, chỉ khi nghi ngờ mới bắt khách bấm).
 * Token dùng 1 lần, hạn ~5 phút → sau mỗi lần gửi request (thành công hay lỗi) gọi ref.reset() để lấy token mới.
 *
 * Props: action ('login' | 'checkout', phải trùng backend), onToken(token | '') mỗi khi có token mới / token hết hạn,
 *        error: chữ đỏ dưới ô (khách bấm gửi khi chưa xác minh xong) — kèm ref.focus() để cuộn tới ô.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** Widget Cloudflare rộng tối thiểu 300px, cao 65px (không đổi được) → cột hẹp hơn thì thu nhỏ theo tỉ lệ cho vừa. */
const MIN_W = 300;
const H = 65;

export const TURNSTILE_ENABLED = SITE_KEY.length > 0;

let scriptPromise = null;

/** Nạp script Turnstile 1 lần cho cả trang (script tạo bằng JS của Next → được CSP 'strict-dynamic' cho chạy). */
function loadTurnstile() {
  if (typeof window === 'undefined') return Promise.reject(new Error('ssr'));
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC;
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
      s.onerror = () => { scriptPromise = null; s.remove(); reject(new Error('turnstile load failed')); };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export default function Turnstile({ action, onToken, error = '', className = '', ref }) {
  const { lang } = useT();
  const wrapRef = useRef(null); // khung đo chiều rộng thật của cột
  const boxRef = useRef(null);  // nơi Cloudflare vẽ widget
  const widgetRef = useRef(null);
  const onTokenRef = useRef(onToken);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!TURNSTILE_ENABLED) return undefined;
    let cancelled = false;
    loadTurnstile().then((ts) => {
      if (cancelled || !boxRef.current) return;
      widgetRef.current = ts.render(boxRef.current, {
        sitekey: SITE_KEY,
        action,
        appearance: 'always', // luôn hiện khung "Đang xác minh… ✓" để khách thấy form được bảo vệ
        size: 'flexible',     // giãn theo chiều rộng form
        theme: 'light',
        language: lang === 'en' ? 'en' : 'vi',
        callback: (token) => onTokenRef.current?.(token),
        'expired-callback': () => onTokenRef.current?.(''),
        'error-callback': () => onTokenRef.current?.(''),
      });
    }).catch(() => { /* chặn quảng cáo / mất mạng: form báo "chưa xác minh" khi bấm gửi */ });
    return () => {
      cancelled = true;
      if (widgetRef.current != null) window.turnstile?.remove(widgetRef.current);
      widgetRef.current = null;
    };
  }, [action, lang]);

  // Cột hẹp hơn 300px (vd. cột tóm tắt đơn ở trang thanh toán) → widget tràn ra ngoài. Thu nhỏ bằng transform: scale
  // (giữ nguyên tỉ lệ khung Cloudflare) và đặt lại chiều cao khung ngoài cho khớp.
  useEffect(() => {
    const wrap = wrapRef.current;
    const box = boxRef.current;
    if (!wrap || !box || typeof ResizeObserver === 'undefined') return undefined;
    const fit = () => {
      const scale = Math.min(1, wrap.clientWidth / MIN_W);
      box.style.width = scale < 1 ? `${MIN_W}px` : '';
      box.style.transform = scale < 1 ? `scale(${scale})` : '';
      wrap.style.height = scale < 1 ? `${H * scale}px` : '';
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  useImperativeHandle(ref, () => ({
    /** Bỏ token cũ (đã dùng) và lấy token mới. */
    reset() {
      onTokenRef.current?.('');
      if (widgetRef.current != null) window.turnstile?.reset(widgetRef.current);
    },
    /** Cuộn tới ô xác minh và đưa focus vào khung (khách chưa xác minh mà đã bấm gửi). */
    focus() {
      const box = boxRef.current;
      if (!box) return;
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      (box.querySelector('iframe') || box).focus({ preventScroll: true });
    },
  }), []);

  if (!TURNSTILE_ENABLED) return null;
  // min-h: giữ chỗ trước khi widget (cao 65px) tải xong → nút bên dưới không bị đẩy xuống. Có lỗi → viền đỏ quanh ô.
  return (
    <div className={className}>
      <div ref={wrapRef} className={`w-full ${error ? 'ring-1 ring-red-500 ring-offset-2' : ''}`}>
        <div ref={boxRef} tabIndex={-1} aria-invalid={error ? true : undefined}
          className="min-h-[65px] origin-top-left outline-none" />
      </div>
      <FieldError className="mt-2">{error}</FieldError>
    </div>
  );
}
