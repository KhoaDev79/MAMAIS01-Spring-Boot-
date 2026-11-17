"use client";
import { motion } from 'framer-motion';
import useReducedMotionSafe from '@/components/motion/useReducedMotionSafe';

/**
 * Hiện dần khi vào màn hình lần đầu (mờ → rõ, trượt nhẹ lên); chạy 1 lần cho nhẹ máy. `delay` để các phần tử lần
 * lượt xuất hiện (stagger). Không khóa cuộn. Giảm chuyển động → hiện sẵn.
 */
export default function ScrollReveal({ children, delay = 0, y = 40, className = '', as = 'div' }) {
  const reduce = useReducedMotionSafe();
  const Tag = motion[as] || motion.div;
  // giảm chuyển động: hiện rõ ngay (đặt lại cả opacity / y của lần vẽ đầu)
  if (reduce) return <Tag className={className} initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0 }}>{children}</Tag>;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ amount: 0.15, once: true }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
}
