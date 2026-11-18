"use client";
import Link from 'next/link';
import { motion } from 'framer-motion';
import { formatVND } from '@/utils/formatCurrency';
import { useEffect, useState } from 'react';
import { useT } from '@/i18n/LanguageProvider';
import SiteImage from '@/components/ui/SiteImage';

const SLIDE_MS = 1200; // rê chuột: mỗi ảnh hiện ~1,2 giây rồi mờ dần sang ảnh kế

const ProductCard = ({ product, aiMatch = false }) => {
  const { t } = useT();
  const [isHovered, setIsHovered] = useState(false);
  // slide: ảnh đang hiện (mờ dần lên ở lớp trên cùng); prev: ảnh vừa rồi, giữ nguyên bên dưới cho tới khi ảnh mới hiện hẳn
  const [{ slide, prev }, setView] = useState({ slide: 0, prev: 0 });
  const go = (next) => setView((v) => (typeof next === 'function' ? next(v) : { slide: next, prev: v.slide }));
  const [warm, setWarm] = useState(false); // đã rê chuột lần nào chưa → mới tải các ảnh sau (trang Shop tải nhanh)

  const SIZE_ORDER = { 'S': 1, 'M': 2, 'L': 3, 'XL': 4, 'XXL': 5 };

  const images = product.images?.length ? product.images : ['https://via.placeholder.com/400x533?text=NO+IMAGE'];
  const multi = images.length > 1;

  // Đang rê chuột: chuyển ngay sang ảnh 2 rồi lần lượt qua tất cả ảnh (lặp lại); rời chuột → về ảnh đầu
  useEffect(() => {
    if (!isHovered || !multi) return undefined;
    const t = setInterval(() => go((v) => ({ slide: (v.slide + 1) % images.length, prev: v.slide })), SLIDE_MS);
    return () => clearInterval(t);
  }, [isHovered, multi, images.length]);

  const onEnter = () => {
    setIsHovered(true);
    setWarm(true);
    if (multi) go(1);
  };
  const onLeave = () => {
    setIsHovered(false);
    go(0);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="group h-full bg-white flex flex-col"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <Link href={`/products/${product.slug || product._id}`} className="block relative h-full flex flex-col">
        {/* Khung ảnh nền xám nhạt; mix-blend-multiply: nền trắng của ảnh sản phẩm hòa vào màu khung */}
        <div className="aspect-[4/5] w-full bg-[#F8F8F8] relative overflow-hidden flex-shrink-0">
          {/* Mỗi ảnh 1 lớp riêng có nền xám (isolate) → mix-blend chỉ hòa với nền khung, không trộn với ảnh khác */}
          {images.map((src, i) => (i === 0 || warm) && (
            <div
              key={`${i}-${src}`}
              className={`absolute inset-0 isolate bg-[#F8F8F8] ${
                i === slide ? 'z-[2] opacity-100 transition-opacity duration-700 ease-in-out' : i === prev ? 'z-[1] opacity-100' : 'z-0 opacity-0'
              }`}
              aria-hidden={i !== 0}
            >
              <SiteImage src={src} alt={i === 0 ? product.name : ''} fill sizes="(min-width: 1024px) 33vw, 50vw"
                className="object-cover mix-blend-multiply scale-[1.12]" />
            </div>
          ))}

          {/* Tìm kiếm thông minh: sản phẩm tìm được nhờ AI (theo ý nghĩa mô tả, không khớp tên) */}
          {aiMatch && (
            <span className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1 bg-white/90 backdrop-blur-sm px-2 py-1 text-[10px] font-semibold uppercase text-[#111]">
              <span aria-hidden="true">✦</span> {t('productCard.aiBadge')}
            </span>
          )}

          {/* Sold Out Overlay */}
          {product.variants?.reduce((sum, v) => sum + (v.stock || 0), 0) === 0 && isHovered && (
            <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px] flex items-center justify-center z-10 transition-all duration-300 pointer-events-none">
              <span className="text-black font-black text-sm tracking-normal uppercase">
                {t('productCard.soldOut')}
              </span>
            </div>
          )}

        </div>

        {/* Thông tin: căn trái dưới khung ảnh — tên, giá (xám); rê chuột hiện các size */}
        <div className="pt-3 pb-2 text-left flex-1">
          <h3 className="text-[12px] sm:text-[13px] font-normal text-[#111] uppercase tracking-normal line-clamp-1">
            {product.name}
          </h3>
          <p className="mt-1 text-[12px] sm:text-[13px] text-[#6B6B6B]">{formatVND(product.price)}</p>
          {product.hasSizes !== false && product.variants?.length > 0 && (
            <p className={`mt-1 h-4 flex gap-2 text-[11px] text-[#6B6B6B] uppercase transition-opacity duration-300 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
              {[...new Set(product.variants.map(v => v.size))]
                .sort((a, b) => (SIZE_ORDER[a] || 99) - (SIZE_ORDER[b] || 99))
                .map(size => <span key={size}>{size}</span>)}
            </p>
          )}
        </div>
      </Link>
    </motion.div>
  );
};

export default ProductCard;
