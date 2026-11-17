"use client";
import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

/**
 * Ảnh thu phóng theo vị trí cuộn. Khung (`className`, quyết định kích thước / tỷ lệ) đứng yên và cắt phần thừa,
 * chỉ ảnh bên trong đổi `scale` → không đổi bố cục, không xô lệch các phần xung quanh.
 * Thang đo = quãng từ lúc khung vừa chạm đáy màn hình tới lúc rời đỉnh màn hình. Bật "giảm chuyển động" → ảnh đứng yên.
 */
export default function ScrollScaleImage({ src, alt = '', from = 1.14, to = 1, className = '', imgClassName = '', priority = false }) {
  const frame = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start end', 'end start'] });
  const scale = useTransform(scrollYProgress, [0, 1], [from, to]);

  return (
    <div ref={frame} className={`relative overflow-hidden bg-[#EDEDED] ${className}`}>
      <motion.img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        style={reduce ? undefined : { scale, willChange: 'transform' }}
        className={`absolute inset-0 h-full w-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
