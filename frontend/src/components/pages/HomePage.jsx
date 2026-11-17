"use client";
import { useEffect } from 'react';
import HeroVideo from '@/components/home/HeroVideo';
import BannerSequence from '@/components/home/BannerSequence';
import TheNewSection from '@/components/home/TheNewSection';
import HomeEndLinks from '@/components/home/HomeEndLinks';
import FashionStorytelling from '@/components/home/story/FashionStorytelling';
import { HOME_BANNERS, BANNER_MOTION, HOME_STORY } from '@/content/homeContent';

/** Id điểm bắt đầu Fashion Storytelling (THE NEW cuộn mượt tới đây). */
const STORY_ID = 'fashion-story';

/**
 * Trang chủ — 1 luồng cuộn duy nhất, không chuyển route:
 * video bìa → chuỗi banner (content/homeContent.js) → THE NEW → Fashion Storytelling (content/homeContent.js) → chân trang.
 */
const HomePage = () => {
  useEffect(() => {
    document.title = 'MAMAIS01';
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="bg-white">
      <HeroVideo />
      <BannerSequence banners={HOME_BANNERS} motion={BANNER_MOTION} />
      <TheNewSection targetId={STORY_ID} />
      <FashionStorytelling id={STORY_ID} sections={HOME_STORY} />
      <HomeEndLinks />
    </div>
  );
};

export default HomePage;
