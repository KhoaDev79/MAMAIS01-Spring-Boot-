"use client";

import { useRef, useState } from 'react';
import Link from 'next/link';
import { focusInvalid } from '@/utils/fieldErrors';
import { ShoppingBag } from 'lucide-react';
import useCart from '@/hooks/useCart';
import { formatVND } from '@/utils/formatCurrency';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';

/** Thẻ sản phẩm trong khung chat: chọn size và thêm vào giỏ ngay */
export default function ChatProductCard({ product, onNavigate }) {
  const { addToCart, openCart } = useCart();
  const { t } = useT();
  const inStockSizes = product.sizes.filter((s) => s.stock > 0);
  const [size, setSizeState] = useState(inStockSizes.length === 1 ? inStockSizes[0].size : '');
  const [sizeError, setSizeError] = useState(false);
  const sizesRef = useRef(null);
  const setSize = (v) => { setSizeState(v); setSizeError(false); };
  const href = `/products/${product.slug}`;

  const handleAdd = () => {
    const variant = product.sizes.find((s) => s.size === size);
    if (!variant) {
      // chưa chọn size → các ô size viền đỏ + rung, nhắc ngay dưới (thẻ nhỏ: không dùng toast che khung chat)
      setSizeError(true);
      requestAnimationFrame(() => focusInvalid(sizesRef.current?.querySelector('button:not(:disabled)')));
      return;
    }
    const added = addToCart({
      product: product.id,
      name: product.name,
      image: product.image,
      price: product.price,
      size,
      qty: 1,
      stock: variant.stock,
    }, { showToast: true, source: 'chatbot' });
    if (added) openCart();
  };

  return (
    <div className="w-[156px] h-full flex-shrink-0 bg-white border border-[#E5E5E5] rounded-xl overflow-hidden flex flex-col">
      <Link href={href} onClick={onNavigate} className="relative block h-[104px] bg-[#F5F5F5]">
        {product.image && (
          <SiteImage src={product.image} alt={product.name} fill sizes="156px" className="object-contain" />
        )}
      </Link>

      <div className="p-2 flex flex-col gap-1.5 flex-1">
        <Link href={href} onClick={onNavigate} className="text-[11px] sm:text-xs font-semibold leading-snug line-clamp-2 hover:underline">
          {product.name}
        </Link>

        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-[11px] sm:text-[13px] font-bold">{formatVND(product.price)}</span>
          {product.originalPrice > product.price && (
            <span className="text-[10px] sm:text-[11px] text-gray-400 line-through">{formatVND(product.originalPrice)}</span>
          )}
        </div>


        {inStockSizes.length > 0 ? (
          <>
            <div ref={sizesRef} role="group" aria-label={t('chat.chooseSize')} className="flex flex-wrap gap-1">
              {product.sizes.map((s) => (
                <button
                  key={s.size}
                  type="button"
                  disabled={s.stock <= 0}
                  onClick={() => setSize(s.size)}
                  data-shake-target="[role=group]"
                  title={s.stock > 0 ? t('chat.left', { n: s.stock }) : t('chat.soldOut')}
                  className={`min-w-[30px] px-1.5 py-1 text-[10px] sm:text-[11px] border rounded transition-colors ${
                    size === s.size
                      ? 'bg-[#111] text-white border-[#111]'
                      : sizeError ? 'border-[#DC2626] text-[#DC2626]' : 'border-[#E5E5E5] hover:border-[#111]'
                  } disabled:opacity-30 disabled:line-through disabled:cursor-not-allowed disabled:hover:border-[#E5E5E5]`}
                >
                  {s.size}
                </button>
              ))}
            </div>
            {sizeError && <p role="alert" className="text-[10px] leading-tight text-[#DC2626]">{t('chat.chooseSize')}</p>}
            <button
              type="button"
              onClick={handleAdd}
              className="mt-auto w-full flex items-center justify-center gap-1.5 bg-[#111] text-white text-[10px] font-semibold uppercase py-1.5 rounded-md hover:bg-gray-800 transition-colors"
            >
              <ShoppingBag size={13} /> {t('chat.add')}
            </button>
          </>
        ) : (
          <p className="mt-auto text-[10px] sm:text-[11px] text-red-500 font-medium">{t('chat.outOfStock')}</p>
        )}
      </div>
    </div>
  );
}
