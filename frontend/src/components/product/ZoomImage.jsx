"use client";
import { useRef, useState } from 'react';
import SiteImage from '@/components/ui/SiteImage';
import { DETAIL_IMAGE } from '@/lib/productPreview';

/** Các nấc phóng: mỗi lần bấm lên 1 nấc; đang ở nấc cuối mà bấm → về ảnh thường. (Ảnh gốc ~1900px → tối đa ×2.5 vẫn nét.) */
const LEVELS = [1.5, 2, 2.5];

/**
 * Ảnh sản phẩm phóng to theo NẤC khi bấm (trang chi tiết sản phẩm, máy tính):
 * - Rê chuột vào ảnh: con trỏ kính lúp (+). Mỗi lần bấm phóng thêm 1 nấc (×1.5 → ×2 → ×2.5) ngay TRONG khung, quanh chỗ
 *   chuột; rê chuột để xem các chỗ khác. Ở nấc lớn nhất con trỏ đổi thành kính lúp (−): bấm lần nữa → về ảnh thường.
 *   Đưa chuột ra ngoài ảnh cũng về ảnh thường.
 * - Khung giữ nguyên kích thước + overflow hidden → bố cục trang không xê dịch.
 * - Rê chuột vào lần đầu mới tải sẵn 1 bản ảnh nét hơn (đủ cho mức phóng) → lúc bấm ảnh nét ngay, trang mở vẫn nhẹ.
 * - Bàn phím: Tab tới ảnh rồi Enter / Space để lên nấc (hết nấc → về thường).
 * - Điện thoại / máy tính bảng: giữ nguyên như cũ (không phóng, vuốt cuộn trang bình thường).
 * - Vị trí phóng cập nhật thẳng vào style (không render lại React) → mượt khi rê chuột.
 * - `placeholder`: link ảnh thẻ sản phẩm vừa bấm (đã có trong cache) → hiện ngay bên dưới, bản nét tải xong vẽ đè lên.
 */
export default function ZoomImage({ src, alt, preload = false, placeholder = null }) {
  const layer = useRef(null);
  const [hiRes, setHiRes] = useState(false); // đã rê chuột lần đầu → gắn bản ảnh nét
  const [level, setLevel] = useState(0); // 0 = ảnh thường, 1..LEVELS.length = nấc phóng
  const zoomed = level > 0;
  const atMax = level === LEVELS.length;

  const follow = (e) => {
    if (!layer.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    layer.current.style.transformOrigin = `${x}% ${y}%`;
  };
  const next = () => { setHiRes(true); setLevel((l) => (l >= LEVELS.length ? 0 : l + 1)); };

  return (
    <div
      role="button" tabIndex={0} aria-pressed={zoomed} aria-label={`${alt} — ${atMax ? 'thu nhỏ' : 'phóng to'}`}
      className={`relative w-full overflow-hidden bg-[#FAFAFA] outline-none focus-visible:ring-1 focus-visible:ring-[#111] ${
        atMax ? '[@media(pointer:fine)]:cursor-zoom-out' : '[@media(pointer:fine)]:cursor-zoom-in'}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHiRes(true); }}
      onPointerMove={(e) => { if (e.pointerType === 'mouse' && zoomed) follow(e); }}
      onPointerLeave={() => setLevel(0)}
      onClick={(e) => {
        if (window.matchMedia('(pointer: coarse)').matches) return; // cảm ứng: không phóng
        follow(e); // phóng quanh đúng chỗ vừa bấm
        next();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (layer.current && !zoomed) layer.current.style.transformOrigin = '50% 50%';
        next();
      }}
    >
      {/* ảnh thường: giữ chiều cao khung (bố cục không đổi) */}
      {placeholder && (
        // eslint-disable-next-line @next/next/no-img-element -- ảnh thẻ đã tải sẵn, chỉ làm nền tạm
        <img src={placeholder} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <SiteImage src={src} alt={alt} width={DETAIL_IMAGE.width} height={DETAIL_IMAGE.height} preload={preload}
        sizes={DETAIL_IMAGE.sizes} className="relative w-full h-auto object-cover" />
      {/* lớp phóng: đè đúng lên ảnh, chỉ hiện khi đang phóng */}
      <div ref={layer} aria-hidden="true"
        className={`absolute inset-0 pointer-events-none transition-[opacity,transform] duration-300 ease-out ${zoomed ? 'opacity-100' : 'opacity-0'}`}
        style={{ transform: `scale(${zoomed ? LEVELS[level - 1] : 1})` }}>
        {hiRes && (
          <SiteImage src={src} alt="" fill quality={90} sizes="(min-width: 1024px) 150vw, 100vw" className="object-cover" />
        )}
      </div>
    </div>
  );
}
