"use client";
import { useEffect } from 'react';
import PageBlocks from '@/components/blocks/PageBlocks';
import { usePageLayout } from '@/lib/pageBlocks';

/**
 * Trang Fashion Storytelling (/the-new) — trang chủ dẫn sang khi khách kéo qua màn THE NEW.
 * Bố cục: admin xếp ở Admin → Product Grid → "Bố cục The New"; chưa xếp thì dùng bố cục mặc định (THE_NEW_BLOCKS).
 * Tĩnh, không hiệu ứng cuộn. Sau khối cuối là footer chung.
 */
export default function StoryPage({ initialLayout }) {
  const { ready, blocks } = usePageLayout('the-new', initialLayout);

  useEffect(() => {
    document.title = 'The New — MAMAÉ Atelier';
    window.scrollTo({ top: 0, behavior: 'instant' }); // nhảy thẳng lên đầu, không trượt (html đang scroll-behavior: smooth)
  }, []);

  // đang tải bố cục → khung trống 1 màn hình (không nháy bố cục mặc định rồi đổi)
  if (!ready) return <div className="h-[100svh] bg-white" />;
  // ảnh bìa đầu trang + banner ngang hiện trọn theo tỷ lệ gốc (không khóa 1 màn hình, không cắt)
  return <PageBlocks id="fashion-story" label="Fashion Storytelling" blocks={blocks} naturalHero naturalBanner />;
}
