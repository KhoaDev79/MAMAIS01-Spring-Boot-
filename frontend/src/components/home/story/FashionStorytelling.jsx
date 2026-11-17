"use client";
import {
  FullWidthBanner, FullScreenImage, SplitBanner, AsymmetricGallery, EditorialSection, ImageCollage, OverlappingImageSection,
} from './StoryLayouts';
import { IntroReveal, Marquee, HorizontalGallery, FeaturedCarousel, QuadGrid, StackedBanners } from './StoryFeatures';
import { storySans } from '@/components/home/fonts';

/** type trong cấu hình → component bố cục. Thêm kiểu mới: viết component (StoryLayouts / StoryFeatures) rồi đăng ký ở đây. */
const LAYOUTS = {
  intro: IntroReveal,
  marquee: Marquee,
  horizontal: HorizontalGallery,
  products: FeaturedCarousel,
  quad: QuadGrid,
  stack: StackedBanners,
  fullwidth: FullWidthBanner,
  fullscreen: FullScreenImage,
  split: SplitBanner,
  asymmetric: AsymmetricGallery,
  editorial: EditorialSection,
  collage: ImageCollage,
  overlap: OverlappingImageSection,
};

/**
 * Fashion Storytelling — phần "tạp chí" ở trang /the-new (trang chủ dẫn sang từ THE NEW).
 * Dữ liệu: HOME_STORY trong content/homeContent.js (thứ tự, bật / tắt, kiểu bố cục, chữ, ô ảnh).
 */
export default function FashionStorytelling({ id, sections }) {
  return (
    <div id={id} aria-label="Fashion Storytelling" className={`${storySans.className} bg-white text-[#111] antialiased`}>
      {sections.filter((s) => s.enabled !== false && LAYOUTS[s.type]).map((s) => {
        const Layout = LAYOUTS[s.type];
        return <Layout key={s.id} s={s} />;
      })}
    </div>
  );
}
