"use client";
import { motion, useReducedMotion } from 'framer-motion';

/**
 * Hiện dần khi vào màn hình (mờ → rõ, trượt nhẹ lên), chạy ngược khi cuộn ra. `delay` để các phần tử lần lượt
 * xuất hiện (stagger). Không khóa cuộn. Giảm chuyển động → hiện sẵn.
 */
export default function ScrollReveal({ children, delay = 0, y = 40, className = '', as = 'div' }) {
  const reduce = useReducedMotion();
  const Tag = motion[as] || motion.div;
  if (reduce) return <Tag className={className}>{children}</Tag>;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ amount: 0.15 }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
}
