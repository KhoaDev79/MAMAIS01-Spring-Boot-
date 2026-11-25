"use client";
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Hộp xác nhận cho thao tác quan trọng (xóa, kết thúc, công khai, ghi đè). Gắn thẳng vào <body> (portal) → luôn nằm
 * giữa màn hình, trên mọi modal khác (modal cha có transform sẽ làm `fixed` bên trong bị lệch).
 */
export default function ConfirmModal({ open, title, message, confirmLabel = 'Xác nhận', danger = false, onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative w-full max-w-md bg-white p-6" style={{ border: '1px solid #E5E5E5' }}>
        <h2 id="confirm-title" className="text-sm font-semibold text-[#111]">{title}</h2>
        {message && <p className="mt-2 text-[13px] leading-relaxed text-[#6B6B6B]">{message}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="h-9 px-5 text-[11px] uppercase tracking-normal text-[#6B6B6B] hover:text-[#111]">Hủy</button>
          <button type="button" onClick={onConfirm} autoFocus
            className={`h-9 px-5 text-[11px] uppercase tracking-normal text-white ${danger ? 'bg-[#B91C1C] hover:bg-[#991B1B]' : 'bg-[#111] hover:bg-[#333]'}`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
