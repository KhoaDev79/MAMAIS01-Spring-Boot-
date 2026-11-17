"use client";
import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

/**
 * Ảnh parallax: khung (`className`, quyết định tỷ lệ) đứng yên và cắt phần thừa; ảnh cao hơn khung một chút và trượt
 * chậm hơn trang khi cuộn (`strength` = % trượt mỗi phía), kèm thu nhẹ `scaleFrom` → 1. Chỉ dùng transform → không
 * xô lệch bố cục; chạy ngược khi cuộn lên. Giảm chuyển động → ảnh đứng yên.
 */
export default function ParallaxImage({ src, alt = '', className = '', strength = 8, scaleFrom = 1.08 }) {
  const frame = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${strength}%`, `${strength}%`]);
  const scale = useTransform(scrollYProgress, [0, 0.6], [scaleFrom, 1]);

  return (
    <div ref={frame} className={`relative overflow-hidden bg-[#EDEDED] ${className}`}>
      <motion.img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="absolute left-0 w-full object-cover"
        // ảnh cao hơn khung (2 × strength) để khi trượt không lộ mép
        style={reduce
          ? { top: 0, height: '100%' }
          : { y, scale, top: `-${strength}%`, height: `${100 + strength * 2}%`, willChange: 'transform' }}
      />
    </div>
  );
}
