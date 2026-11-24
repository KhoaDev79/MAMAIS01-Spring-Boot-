"use client";
import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import useReducedMotionSafe from '@/components/motion/useReducedMotionSafe';
import SiteImage from '@/components/ui/SiteImage';

/**
 * Ảnh thu lại theo vị trí cuộn.
 * - Ô bao ngoài (`className`, quyết định kích thước / tỷ lệ) giữ nguyên chỗ trong bố cục → không xô lệch phần khác.
 * - Khung ảnh bên trong thu nhỏ từ `frameFrom` về `frameTo` khi ô đi từ giữa màn hình lên khỏi đỉnh màn hình
 *   (lộ nền trắng xung quanh); ảnh trong khung lùi nhẹ từ `imageFrom` về `imageTo` suốt quãng ô đi qua màn hình.
 * Gắn trực tiếp với vị trí cuộn → cuộn ngược lên là phóng lại ngay. Bật "giảm chuyển động" → đứng yên.
 */
export default function ScrollScaleImage({
  src, alt = '', className = '', priority = false, sizes = '100vw',
  frameFrom = 1, frameTo = 0.82, imageFrom = 1.1, imageTo = 1,
  // quãng cuộn khung thu nhỏ: [bắt đầu, xong] theo tiến độ 0–1 (0.5 ≈ ô giữa màn hình, 1 = ô rời đỉnh). Ngắn hơn = thu nhanh hơn
  frameRange = [0.5, 1],
}) {
  const box = useRef(null);
  const reduce = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: box, offset: ['start end', 'end start'] });
  // 0 = ô vừa chạm đáy màn hình · 0.5 ≈ ô nằm giữa màn hình · 1 = ô vừa rời đỉnh màn hình
  const frameScale = useTransform(scrollYProgress, frameRange, [frameFrom, frameTo]);
  const imageScale = useTransform(scrollYProgress, [0, 1], [imageFrom, imageTo]);

  return (
    <div ref={box} className={`relative bg-white ${className}`}>
      <motion.div
        className="absolute inset-0 overflow-hidden bg-[#EDEDED]"
        style={reduce ? { scale: 1 } : { scale: frameScale, willChange: 'transform' }}
      >
        <motion.div
          className="absolute inset-0"
          style={reduce ? { scale: 1 } : { scale: imageScale, willChange: 'transform' }}
        >
          <SiteImage src={src} alt={alt} fill sizes={sizes} preload={priority} draggable={false} className="object-cover" />
        </motion.div>
      </motion.div>
    </div>
  );
}
