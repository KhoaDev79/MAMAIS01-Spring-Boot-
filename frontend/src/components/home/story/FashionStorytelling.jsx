"use client";
import {
  FullWidthBanner, FullScreenImage, SplitBanner, AsymmetricGallery, EditorialSection, ImageCollage, OverlappingImageSection,
} from './StoryLayouts';

/** type trong cấu hình → component bố cục. Thêm kiểu mới: viết component ở StoryLayouts rồi đăng ký ở đây. */
const LAYOUTS = {
  fullwidth: FullWidthBanner,
  fullscreen: FullScreenImage,
  split: SplitBanner,
  asymmetric: AsymmetricGallery,
  editorial: EditorialSection,
  collage: ImageCollage,
  overlap: OverlappingImageSection,
};

/**
 * Fashion Storytelling — phần "tạp chí" nằm ngay dưới THE NEW, cùng trang chủ (không route mới).
 * Dữ liệu: HOME_STORY trong content/homeContent.js (thứ tự, bật / tắt, kiểu bố cục, chữ, ô ảnh).
 */
export default function FashionStorytelling({ id, sections }) {
  return (
    <div id={id} aria-label="Fashion Storytelling" className="scroll-mt-0">
      {sections.filter((s) => s.enabled !== false && LAYOUTS[s.type]).map((s) => {
        const Layout = LAYOUTS[s.type];
        return <Layout key={s.id} s={s} />;
      })}
    </div>
  );
}
