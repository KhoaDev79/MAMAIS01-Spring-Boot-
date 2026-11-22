"use client";
import { useSiteImages, isVideoUrl, videoPoster } from '@/lib/siteImages';
import SiteImage from '@/components/ui/SiteImage';

/** Video / ảnh bìa toàn màn hình đầu trang chủ (ô ảnh "home.hero", admin thay ở Hình ảnh website). */
export default function HeroVideo() {
  const img = useSiteImages();
  const src = img('home.hero');
  return (
    <section className="relative h-screen overflow-hidden bg-[#111]">
      {isVideoUrl(src) ? (
        <video
          key={src}
          src={src}
          poster={videoPoster(src)}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      ) : (
        <SiteImage src={src} alt="MAMAÉ Atelier" fill sizes="100vw" preload className="object-cover object-center" />
      )}
    </section>
  );
}
