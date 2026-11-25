"use client";
import { useRef, useState } from 'react';
import ZoomImage from '@/components/product/ZoomImage';

/**
 * Bộ ảnh trang chi tiết sản phẩm:
 * - Điện thoại / máy tính bảng (< lg): vuốt ngang từng ảnh (scroll-snap), ảnh tràn hết bề ngang màn hình,
 *   có chấm chỉ ảnh đang xem đặt đè lên đáy ảnh, không nền (mix-blend-difference → tự đảo màu, rõ trên cả ảnh sáng lẫn tối) (bấm chấm để nhảy tới ảnh).
 * - Máy tính (lg+): xếp dọc như cũ, mỗi ảnh phóng to bằng kính lúp (ZoomImage).
 */
export default function ProductGallery({ images = [], name, placeholder = null, placeholderFor = null }) {
  const track = useRef(null);
  const [active, setActive] = useState(0);

  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== active) setActive(i);
  };

  const goTo = (i) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <div className="relative -mx-4 w-[calc(100%+2rem)] sm:-mx-6 sm:w-[calc(100%+3rem)] lg:mx-0 lg:w-[60%] min-w-0">
      <div
        ref={track}
        onScroll={onScroll}
        className="flex lg:flex-col gap-0 lg:gap-1 overflow-x-auto lg:overflow-visible snap-x snap-mandatory lg:snap-none overscroll-x-contain no-scrollbar"
      >
        {images.map((img, i) => (
          <div key={i} className="w-full shrink-0 snap-center snap-always lg:shrink">
            <ZoomImage src={img} alt={`${name} - Image ${i + 1}`} preload={i === 0}
              placeholder={i === 0 && placeholderFor === img ? placeholder : null} />
          </div>
        ))}
      </div>

      {images.length > 1 && (
        <div className="lg:hidden absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 mix-blend-difference">
          {images.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Ảnh ${i + 1}`}
              aria-current={i === active}
              className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-4 bg-white' : 'w-1.5 bg-white/50'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
