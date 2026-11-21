"use client";
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { trackOrderAPI } from '@/api/orderApi';
import { formatVND } from '@/utils/formatCurrency';
import { useT } from '@/i18n/LanguageProvider';
import { carrierName } from '@/utils/shipping';

/** Khách (kể cả chưa đăng nhập) tra cứu đơn bằng mã đơn + SĐT đặt hàng — dùng API công khai POST /orders/track. */
export default function TrackOrderPage() {
  const { t } = useT();
  const params = useSearchParams();
  const [code, setCode] = useState(params.get('code') || '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    if (!code.trim() || !phone.trim()) { setError(t('track.required')); return; }
    setLoading(true);
    try {
      const { data } = await trackOrderAPI(code.trim(), phone.trim());
      setOrder(data.order);
    } catch (err) {
      setError(err.response?.status === 404 ? t('track.notFound') : (err.response?.data?.message || t('track.notFound')));
    } finally {
      setLoading(false);
    }
  };

  const input = 'w-full bg-transparent border-0 border-b border-[#E5E5E5] px-0 py-2 text-sm text-[#111] focus:outline-none focus:border-[#111]';
  const label = 'block text-[10px] uppercase font-semibold text-[#6B6B6B] mb-1';

  return (
    <div className="min-h-screen pt-28 pb-24 bg-white text-[#111]">
      <div className="max-w-lg mx-auto px-4">
        <h1 className="text-xl font-bold uppercase mb-2">{t('track.title')}</h1>
        <p className="text-sm text-[#6B6B6B] mb-8">{t('track.intro')}</p>

        <form onSubmit={submit} className="space-y-6" noValidate>
          <div>
            <label htmlFor="track-code" className={label}>{t('track.code')}</label>
            <input id="track-code" name="code" value={code} onChange={(e) => setCode(e.target.value)} className={input} placeholder="DH…" autoComplete="off" />
          </div>
          <div>
            <label htmlFor="track-phone" className={label}>{t('track.phone')}</label>
            <input id="track-phone" name="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} autoComplete="tel" />
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={loading} className="w-full bg-black text-white py-3 rounded-md text-sm font-bold uppercase disabled:opacity-60">
            {loading ? t('track.searching') : t('track.submit')}
          </button>
        </form>

        {order && (
          <section className="mt-10 bg-gray-50 rounded-lg p-4 space-y-2 text-sm" aria-live="polite">
            <p className="font-bold text-base">{order.code}</p>
            <p><strong>{t('track.status')}:</strong> {t(`account.status.${order.orderStatus}`)}</p>
            <p><strong>{t('track.payment')}:</strong> {t(`account.payment.${order.paymentMethod}`)} · {t(`account.paymentStatus.${order.paymentStatus}`)}</p>
            {order.createdAt && <p><strong>{t('track.placedAt')}:</strong> {new Date(order.createdAt).toLocaleDateString()}</p>}
            {order.province && <p><strong>{t('track.province')}:</strong> {order.province}</p>}
            {order.trackingNumber && (
              <p><strong>{t('track.trackingNumber')}:</strong> <span className="font-mono">{order.trackingNumber}</span> · {carrierName(order.carrier)}</p>
            )}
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
