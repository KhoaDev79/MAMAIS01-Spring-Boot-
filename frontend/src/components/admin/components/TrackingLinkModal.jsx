"use client";
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ExternalLink, X } from 'lucide-react';
import { updateOrderTrackingAPI } from '@/api/orderApi';
import { orderCode } from '@/utils/orderCode';
import { isSpxTrackingUrl, isValidTrackingNumber, trackingNumberFromUrl } from '@/utils/tracking';

const input = 'w-full border border-[#E5E5E5] px-3 py-2 text-sm text-[#111] focus:outline-none focus:border-[#111]';
const labelCls = 'block text-[10px] text-[#6B6B6B] uppercase tracking-normal mb-1';

/**
 * Gắn link tra cứu SPX vào đơn (sau khi tạo vận đơn trên SPX). Đơn "Đã xác nhận": tick sẵn "chuyển sang Đang giao + gửi email";
 * đơn "Đang giao": tick để gửi lại email có link mới. Đơn chuyển khoản chưa nhận tiền thì chưa chuyển sang Đang giao được.
 */
export default function TrackingLinkModal({ order, onClose, onSaved }) {
  const status = order.orderStatus;
  const unpaidTransfer = order.paymentMethod === 'bank_transfer' && order.paymentStatus !== 'paid';
  const [url, setUrl] = useState(order.trackingUrl || '');
  const [number, setNumber] = useState(order.trackingNumber || '');
  const [notify, setNotify] = useState(status === 'confirmed' ? !unpaidTransfer : status === 'shipping' && !order.trackingUrl);
  const [saving, setSaving] = useState(false);
  const urlRef = useRef(null);

  useEffect(() => {
    urlRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape' && !saving) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  const trimmed = url.trim();
  const urlError = trimmed && !isSpxTrackingUrl(trimmed) ? 'Link phải là link https của SPX (spx.vn)' : '';
  const numberError = !isValidTrackingNumber(number) ? 'Mã vận đơn chỉ gồm chữ, số, dấu gạch ngang (4–40 ký tự)' : '';
  const notifyBlocked = status === 'confirmed' && unpaidTransfer;
  const canSave = Boolean(trimmed) && !urlError && !numberError && !saving && !(notify && notifyBlocked);

  const onUrlChange = (v) => {
    setUrl(v);
    if (!number) setNumber(trackingNumberFromUrl(v)); // link SPX có sẵn mã vận đơn → điền giúp
  };

  const save = async (clear = false) => {
    setSaving(true);
    try {
      const body = clear ? { trackingUrl: '', trackingNumber: '' }
        : { trackingUrl: trimmed, trackingNumber: number.trim().toUpperCase(), notify: status !== 'completed' && notify };
      const { data } = await updateOrderTrackingAPI(order._id, body);
      toast.success(clear ? 'Đã gỡ link vận chuyển'
        : body.notify ? (status === 'confirmed' ? 'Đã lưu link, đơn chuyển sang Đang giao và gửi email cho khách' : 'Đã lưu link và gửi email cho khách')
          : 'Đã lưu link vận chuyển');
      onSaved(data.order);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không lưu được link vận chuyển');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="tracking-title" className="w-full max-w-md bg-white" style={{ border: '1px solid #E5E5E5' }}>
        <div className="flex items-center justify-between p-5" style={{ borderBottom: '1px solid #E5E5E5' }}>
          <h2 id="tracking-title" className="text-sm font-semibold uppercase tracking-normal text-[#111]">
            Vận chuyển SPX · {orderCode(order)}
          </h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Đóng" className="text-[#6B6B6B] hover:text-[#111]"><X size={18} /></button>
        </div>

        <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); if (canSave) save(); }}>
          <p className="text-xs text-[#6B6B6B]">Tạo vận đơn trên SPX xong, dán link tra cứu SPX cung cấp vào đây. Khách sẽ thấy nút &quot;Theo dõi vận chuyển&quot; ở trang Tra cứu đơn và trong email.</p>
          <div>
            <label htmlFor="tracking-url" className={labelCls}>Link tra cứu SPX *</label>
            <input id="tracking-url" ref={urlRef} type="url" inputMode="url" value={url} onChange={(e) => onUrlChange(e.target.value)}
              placeholder="https://spx.vn/track?SPXVN…" className={input} aria-invalid={Boolean(urlError)} />
            {urlError && <p className="mt-1 text-xs text-[#DC2626]">{urlError}</p>}
            {trimmed && !urlError && (
              <a href={trimmed} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-[#6B6B6B] underline underline-offset-2 hover:text-[#111]">
                Mở thử link <ExternalLink size={11} />
              </a>
            )}
          </div>
          <div>
            <label htmlFor="tracking-number" className={labelCls}>Mã vận đơn (không bắt buộc)</label>
            <input id="tracking-number" type="text" value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())}
              placeholder="SPXVN…" className={`${input} font-mono`} aria-invalid={Boolean(numberError)} />
            {numberError && <p className="mt-1 text-xs text-[#DC2626]">{numberError}</p>}
          </div>

          {status !== 'completed' && (
            <label className="flex items-start gap-2 text-sm text-[#111] cursor-pointer">
              <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="mt-0.5 accent-black" />
              <span>
                {status === 'confirmed' ? 'Chuyển đơn sang "Đang giao" và gửi email kèm link cho khách' : 'Gửi email kèm link mới cho khách'}
                {notify && notifyBlocked && (
                  <span className="mt-1 block text-xs text-[#B45309]">Đơn chuyển khoản chưa nhận tiền: ghi nhận thanh toán trước, hoặc bỏ tick để chỉ lưu link.</span>
                )}
              </span>
            </label>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            {order.trackingUrl ? (
              <button type="button" onClick={() => { if (window.confirm('Gỡ link vận chuyển khỏi đơn này?')) save(true); }} disabled={saving}
                className="text-xs text-[#DC2626] underline underline-offset-2 hover:opacity-70 disabled:opacity-40">Gỡ link</button>
            ) : <span />}
            <div className="flex gap-3">
              <button type="button" onClick={onClose} disabled={saving}
                className="px-4 py-2 text-xs uppercase tracking-normal text-[#6B6B6B] hover:text-[#111]">Hủy</button>
              <button type="submit" disabled={!canSave}
                className="bg-[#111] px-4 py-2 text-xs font-medium uppercase tracking-normal text-white hover:bg-black/80 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed">
                {saving ? 'Đang lưu…' : 'Lưu'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
