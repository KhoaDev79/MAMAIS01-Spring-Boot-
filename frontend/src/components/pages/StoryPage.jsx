"use client";
import { useEffect } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import FashionStorytelling from '@/components/home/story/FashionStorytelling';
import { HOME_STORY } from '@/content/homeContent';

/**
 * Trang Fashion Storytelling (/the-new) — trang chủ dẫn sang khi khách kéo qua màn THE NEW.
 * Cuộn liên tục, mượt (không chia trang); các hiệu ứng chạy theo tiến độ cuộn. Thanh mảnh trên cùng = đã đọc bao nhiêu.
 * Sau section cuối là footer chung.
 */
export default function StoryPage() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 32, mass: 0.3 });

  useEffect(() => {
    document.title = 'The New — MAMAIS01';
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      {!reduce && (
        <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-[#111]" style={{ scaleX: progress }} />
      )}
      <FashionStorytelling id="fashion-story" sections={HOME_STORY} />
    </>
  );
}
