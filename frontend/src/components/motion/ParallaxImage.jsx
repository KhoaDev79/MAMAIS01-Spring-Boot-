"use client";
import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';

/**
 * Ảnh parallax: khung (`className`, quyết định tỷ lệ) đứng yên và cắt phần thừa; ảnh cao hơn khung một chút và trượt
 * chậm hơn trang khi cuộn (`strength` = % trượt mỗi phía), kèm thu nhẹ `scaleFrom` → 1. Tiến độ cuộn đi qua 1 lò xo
 * nên ảnh trôi mượt, không giật theo từng nấc lăn chuột. Rê chuột → ảnh phóng nhẹ (`hoverZoom`).
 * Chỉ dùng transform → không xô lệch bố cục; chạy ngược khi cuộn lên. Giảm chuyển động → ảnh đứng yên.
 */
export default function ParallaxImage({ src, alt = '', className = '', strength = 8, scaleFrom = 1.08, hoverZoom = true, eager = false }) {
  const frame = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start end', 'end start'] });
  const progress = useSpring(scrollYProgress, { stiffness: 180, damping: 36, mass: 0.35 });
  const y = useTransform(progress, [0, 1], [`-${strength}%`, `${strength}%`]);
  const scale = useTransform(progress, [0, 0.6], [scaleFrom, 1]);

  return (
    <div ref={frame} className={`group/img relative overflow-hidden bg-[#EDEDED] ${className}`}>
      {/* lớp phóng khi rê chuột tách riêng để không đụng transform của parallax */}
      <div className={`absolute inset-0 ${hoverZoom && !reduce ? 'transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/img:scale-[1.05]' : ''}`}>
        <motion.img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          className="absolute left-0 w-full object-cover"
          // ảnh cao hơn khung (2 × strength) để khi trượt không lộ mép
          style={reduce
            ? { top: 0, height: '100%' }
            : { y, scale, top: `-${strength}%`, height: `${100 + strength * 2}%`, willChange: 'transform' }}
        />
      </div>
    </div>
  );
}
