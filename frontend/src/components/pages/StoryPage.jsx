"use client";
import { useEffect } from 'react';
import FashionStorytelling from '@/components/home/story/FashionStorytelling';
import { HOME_STORY } from '@/content/homeContent';
import usePagedScroll from '@/components/motion/usePagedScroll';

/**
 * Trang Fashion Storytelling (/the-new) — trang chủ dẫn sang khi khách kéo qua màn THE NEW.
 * Mỗi chương là 1 trang đúng bằng màn hình; cuộn 1 lần = sang chương kế (usePagedScroll). Sau chương cuối là footer.
 */
export default function StoryPage() {
  useEffect(() => {
    document.title = 'The New — MAMAIS01';
    window.scrollTo(0, 0);
  }, []);

  // graceMs: nuốt quán tính của cú lăn chuột vừa đưa khách từ trang chủ sang
  usePagedScroll('.snap-page', { graceMs: 1200 });

  return <FashionStorytelling id="fashion-story" sections={HOME_STORY} />;
}
