"use client";
import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import useReducedMotionSafe from '@/components/motion/useReducedMotionSafe';
import SiteImage from '@/components/ui/SiteImage';

/**
 * Ảnh parallax: khung (`className`, quyết định tỷ lệ) đứng yên và cắt phần thừa; ảnh cao hơn khung một chút và trượt
 * chậm hơn trang khi cuộn (`strength` = % trượt mỗi phía). Chỉ 1 transform dọc, không lò xo (nhẹ máy khi trang
 * có nhiều ảnh). Rê chuột → ảnh phóng nhẹ (`hoverZoom`, CSS).
 * Chỉ dùng transform → không xô lệch bố cục; chạy ngược khi cuộn lên. Giảm chuyển động → ảnh đứng yên.
 */
export default function ParallaxImage({ src, alt = '', className = '', strength = 8, hoverZoom = true, eager = false, sizes = '(min-width: 768px) 60vw, 100vw' }) {
  const frame = useRef(null);
  const reduce = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${strength}%`, `${strength}%`]);

  return (
    <div ref={frame} className={`group/img relative overflow-hidden bg-[#EDEDED] ${className}`}>
      {/* lớp phóng khi rê chuột tách riêng để không đụng transform của parallax */}
      <div className={`absolute inset-0 ${hoverZoom && !reduce ? 'transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/img:scale-[1.05]' : ''}`}>
        <motion.div
          className="absolute left-0 w-full"
          // ảnh cao hơn khung (2 × strength) để khi trượt không lộ mép
          style={reduce
            ? { y: 0, top: 0, height: '100%' }
            : { y, top: `-${strength}%`, height: `${100 + strength * 2}%` }}
        >
          <SiteImage src={src} alt={alt} fill sizes={sizes} preload={eager} draggable={false} className="object-cover" />
        </motion.div>
      </div>
    </div>
  );
}
