"use client";
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import HeroVideo from '@/components/home/HeroVideo';
import BannerSequence from '@/components/home/BannerSequence';
import TheNewSection from '@/components/home/TheNewSection';
import { HOME_BANNERS, BANNER_MOTION, STORY_PATH } from '@/content/homeContent';
import useScrollPastEnd from '@/components/motion/useScrollPastEnd';

/**
 * Trang chủ: video bìa → chuỗi banner (content/homeContent.js) → THE NEW (kèm bản tin, mạng xã hội, link pháp lý)
 * là KẾT THÚC. Khách đã ở cuối trang mà kéo tiếp xuống (hoặc bấm THE NEW) → sang trang Storytelling (STORY_PATH).
 */
const HomePage = () => {
  const router = useRouter();

  useEffect(() => {
    document.title = 'MAMAÉ Atelier';
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    router.prefetch(STORY_PATH);
  }, [router]);

  useScrollPastEnd(() => router.push(STORY_PATH));

  return (
    <div className="bg-white">
      <HeroVideo />
      <BannerSequence banners={HOME_BANNERS} motion={BANNER_MOTION} />
      <TheNewSection href={STORY_PATH} />
    </div>
  );
};

export default HomePage;
