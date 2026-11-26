"use client";
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import PageBlocks from '@/components/blocks/PageBlocks';
import TheNewSection from '@/components/home/TheNewSection';
import { usePageLayout } from '@/lib/pageBlocks';
import { STORY_PATH } from '@/content/homeContent';
import useScrollPastEnd from '@/components/motion/useScrollPastEnd';

/**
 * Trang chủ: các khối (mặc định: video bìa → 1 banner ngang tràn màn hình, cao theo tỷ lệ ảnh — HOME_BLOCKS; admin xếp lại ở
 * Admin → Product Grid → "Bố cục Trang chủ") → THE NEW (kèm bản tin, mạng xã hội, link pháp lý) là KẾT THÚC.
 * Khách đã ở cuối trang mà kéo tiếp xuống (hoặc bấm THE NEW) → sang trang Storytelling (STORY_PATH).
 */
const HomePage = ({ initialLayout }) => {
  const router = useRouter();
  const { ready, blocks } = usePageLayout('home', initialLayout);

  useEffect(() => {
    document.title = 'MAMAÉ Atelier';
    window.history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, behavior: 'instant' }); // nhảy thẳng lên đầu, không trượt (html đang scroll-behavior: smooth)
    router.prefetch(STORY_PATH);
  }, [router]);

  useScrollPastEnd(() => router.push(STORY_PATH));

  return (
    <div className="bg-white">
      {/* đang tải bố cục → nền tối 1 màn hình (như video bìa) thay vì nháy bố cục mặc định */}
      {ready ? <PageBlocks label="MAMAÉ Atelier" blocks={blocks} naturalBanner hideBannerOnMobile /> : <div className="h-[100svh] bg-[#111]" />}
      <TheNewSection href={STORY_PATH} />
    </div>
  );
};

export default HomePage;
