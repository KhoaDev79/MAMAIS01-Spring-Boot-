"use client";
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { trackOrderAPI } from '@/api/orderApi';
import { formatVND } from '@/utils/formatCurrency';
import CarrierTracking from '@/components/order/CarrierTracking';
import { useT } from '@/i18n/LanguageProvider';
import { useHasMounted } from '@/hooks/useHasMounted';

// Lần tra cứu gần nhất (mã + SĐT) giữ trong sessionStorage: tải lại trang (F5) tự tra lại, không mất kết quả.
// SĐT KHÔNG đưa lên URL (lộ trong lịch sử trình duyệt / link chia sẻ); sessionStorage tự xóa khi đóng tab.
const STORAGE_KEY = 'mamais01-track-order';

function readSaved(urlCode) {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (!v || typeof v.code !== 'string' || typeof v.phone !== 'string') return null;
    // Link có mã đơn KHÁC lần tra trước (vd. bấm từ email đơn khác) → không tự điền
    if (urlCode && urlCode.trim().toLowerCase() !== v.code.toLowerCase()) return null;
    return v;
  } catch {
    return null;
  }
}

/** Khách (kể cả chưa đăng nhập) tra cứu đơn bằng mã đơn + SĐT đặt hàng — dùng API công khai POST /orders/track. */
export default function TrackOrderPage() {
  const params = useSearchParams();
  const hasMounted = useHasMounted();
  // Trên server / lúc hydrate: form trống như cũ. Chạy trên trình duyệt: khôi phục lần tra trước (key đổi → khởi tạo lại).
  const restore = hasMounted ? readSaved(params.get('code')) : null;
  return <TrackOrderContent key={hasMounted ? 'client' : 'server'} restore={restore} urlCode={params.get('code') || ''} />;
}

function TrackOrderContent({ restore, urlCode }) {
  const { t } = useT();
  const [code, setCode] = useState(restore?.code ?? urlCode);
  const [phone, setPhone] = useState(restore?.phone ?? '');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(restore));

  const request = (c, p) => trackOrderAPI(c, p).then(({ data }) => {
    setOrder(data.order);
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ code: c, phone: p })); } catch { /* chế độ riêng tư: bỏ qua */ }
    // Mã đơn lên URL (không có SĐT): link / lịch sử vẫn mở đúng đơn
    const url = new URL(window.location.href);
    url.searchParams.set('code', c);
    window.history.replaceState(window.history.state, '', url);
  }).catch((err) => {
    setError(err.response?.status === 404 ? t('track.notFound') : (err.response?.data?.message || t('track.notFound')));
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* bỏ qua */ }
  }).finally(() => setLoading(false));

  // Tải lại trang có lần tra trước → tra lại để thấy trạng thái mới nhất
  useEffect(() => {
    if (restore) request(restore.code, restore.phone);
    // chỉ chạy 1 lần khi mở trang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    if (!code.trim() || !phone.trim()) { setError(t('track.required')); return; }
    setLoading(true);
    request(code.trim(), phone.trim());
  };

  const input = 'w-full bg-transparent border-0 border-b border-[#E5E5E5] px-0 py-2 text-sm text-[#111] focus:outline-none focus:border-[#111]';
  const label = 'block text-[10px] uppercase font-semibold text-[#6B6B6B] mb-1';

  return (
    <div className="min-h-screen pt-28 pb-24 bg-white text-[#111]">
      <div className="max-w-lg mx-auto px-4">
        <h1 className="text-[14px] sm:text-xl font-bold uppercase mb-2">{t('track.title')}</h1>
        <p className="text-[12px] sm:text-sm text-[#6B6B6B] mb-8">{t('track.intro')}</p>

        <form onSubmit={submit} className="space-y-6" noValidate>
          <div>
            <label htmlFor="track-code" className={label}>{t('track.code')}</label>
            <input id="track-code" name="code" value={code} onChange={(e) => setCode(e.target.value)} className={input} placeholder="DH…" autoComplete="off" />
          </div>
          <div>
            <label htmlFor="track-phone" className={label}>{t('track.phone')}</label>
            <input id="track-phone" name="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} autoComplete="tel" />
          </div>
          {error && <p role="alert" className="text-[12px] sm:text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={loading} className="w-full bg-black text-white py-3 rounded-md text-[12px] sm:text-sm font-bold uppercase disabled:opacity-60">
            {loading ? t('track.searching') : t('track.submit')}
          </button>
        </form>

        {order && (
          <section className="mt-10 bg-gray-50 rounded-lg p-4 space-y-2 text-[12px] sm:text-sm" aria-live="polite">
            <p className="font-bold text-[12px] sm:text-base">{order.code}</p>
            <p><strong>{t('track.status')}:</strong> {t(`account.status.${order.orderStatus}`)}</p>
            <p><strong>{t('track.payment')}:</strong> {t(`account.payment.${order.paymentMethod}`)} · {t(`account.paymentStatus.${order.paymentStatus}`)}</p>
            {order.createdAt && <p><strong>{t('track.placedAt')}:</strong> {new Date(order.createdAt).toLocaleDateString()}</p>}
            {order.province && <p><strong>{t('track.province')}:</strong> {order.province}</p>}
            <CarrierTracking order={order} className="pt-3 border-t border-gray-200" />
            <div className="pt-2 border-t border-gray-200">
              <p className="font-semibold mb-1">{t('track.items')}</p>
              <ul className="space-y-1">
                {order.items.map((it, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span>{it.name}{it.size && it.size !== 'ONE SIZE' ? ` · ${it.size}` : ''} × {it.qty}</span>
                    <span>{formatVND(it.price * it.qty)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="pt-2 border-t border-gray-200 font-bold flex justify-between"><span>{t('track.total')}</span><span>{formatVND(order.totalPrice)}</span></p>
          </section>
        )}
      </div>
    </div>
  );
}
