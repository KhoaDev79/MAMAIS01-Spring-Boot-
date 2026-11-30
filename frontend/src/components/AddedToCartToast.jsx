"use client";
import toast from 'react-hot-toast';
import { Check, X } from 'lucide-react';
import SiteImage from '@/components/ui/SiteImage';
import useCartStore from '@/store/useCartStore';
import { formatVND } from '@/utils/formatCurrency';
import { sizeText } from '@/utils/sizeLabel';

/**
 * Thông báo "Đã thêm vào giỏ" dạng thẻ nhỏ (thay chữ + emoji): ảnh, tên, size · giá, nút "Xem giỏ hàng".
 * Toaster nằm NGOÀI LanguageProvider → nhận chữ đã dịch qua `labels`, không gọi useT.
 * Cùng id: thêm liên tiếp nhiều món thì thẻ được thay, không chồng nhiều thẻ.
 */
function AddedCard({ toastRef, item, labels }) {
  const detail = [sizeText(item.size), formatVND(item.price)].filter(Boolean).join(' · ');
  return (
    <div
      role="status"
      className={`w-[320px] max-w-[calc(100vw-32px)] bg-white border border-[#E5E5E5] shadow-[0_8px_24px_rgba(0,0,0,0.08)] transition-all duration-300 ${
        toastRef.visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'}`}
    >
      <div className="flex gap-3 p-3">
        <div className="w-14 h-14 shrink-0 bg-[#F5F5F5] overflow-hidden">
          {item.image && <SiteImage src={item.image} alt="" width={112} height={112} sizes="56px" className="w-full h-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.04em] text-[#6B6B6B]">
            <Check size={12} strokeWidth={2} className="text-[#111]" aria-hidden="true" /> {labels.title}
          </p>
          <p className="mt-1 text-[11px] font-semibold uppercase text-[#111] truncate">{item.name}</p>
          <p className="mt-0.5 text-[11px] text-[#6B6B6B]">{detail}</p>
        </div>
        <button type="button" onClick={() => toast.dismiss(toastRef.id)} aria-label={labels.close}
          className="self-start -mr-1 -mt-1 p-1 text-[#9E9E9E] hover:text-[#111] transition-colors">
          <X size={14} strokeWidth={1.5} />
        </button>
      </div>
      <button
        type="button"
        onClick={() => { toast.dismiss(toastRef.id); useCartStore.getState().openCart(); }}
        className="block w-full h-10 bg-[#111] text-white text-[10px] sm:text-[11px] uppercase tracking-[0.04em] hover:bg-[#333] transition-colors"
      >
        {labels.viewCart}
      </button>
    </div>
  );
}

export function showAddedToCart(item, labels) {
  toast.custom((tt) => <AddedCard toastRef={tt} item={item} labels={labels} />, { id: 'added-to-cart', duration: 3500 });
}
