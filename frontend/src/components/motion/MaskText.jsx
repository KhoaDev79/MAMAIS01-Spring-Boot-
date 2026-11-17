"use client";
import { motion } from 'framer-motion';
import useReducedMotionSafe from '@/components/motion/useReducedMotionSafe';

/**
 * Chữ hiện theo từng từ, trồi lên từ sau 1 "mặt nạ" (kiểu tạp chí). `once=false` → chạy lại khi cuộn ra / vào.
 * `animateOnMount` → chạy ngay khi trang mở (dùng cho tiêu đề đầu trang). Giảm chuyển động → hiện sẵn.
 */
export default function MaskText({ text, className = '', delay = 0, stagger = 0.06, once = false, animateOnMount = false }) {
  const reduce = useReducedMotionSafe();
  if (typeof text !== 'string' || reduce) return <span className={className}>{text}</span>;
  const words = text.split(' ');
  const trigger = animateOnMount
    ? { animate: 'show' }
    : { whileInView: 'show', viewport: { once, amount: 0.4 } };
  return (
    <motion.span className={className} initial="hide" {...trigger} aria-label={text}>
      {words.map((w, i) => (
        <span key={`${w}-${i}`} aria-hidden className="inline-block overflow-hidden align-bottom pt-[0.2em] -mt-[0.2em] pb-[0.08em] -mb-[0.08em]">
          <motion.span
            className="inline-block"
            variants={{ hide: { y: '130%' }, show: { y: '0%' } }}
            transition={{ duration: 1, delay: delay + i * stagger, ease: [0.22, 1, 0.36, 1] }}
          >
            {w}
          </motion.span>
          {i < words.length - 1 && ' '}
        </span>
      ))}
    </motion.span>
  );
}
