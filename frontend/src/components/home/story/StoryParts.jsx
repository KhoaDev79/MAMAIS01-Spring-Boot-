"use client";
import Link from 'next/link';
import { useSiteImages } from '@/lib/siteImages';
import ParallaxImage from '@/components/motion/ParallaxImage';
import ScrollReveal from '@/components/motion/ScrollReveal';
import MaskText from '@/components/motion/MaskText';
import { display } from '@/components/home/fonts';

/** Phần dùng chung của các section Storytelling: ảnh (theo ô ảnh), tiêu đề, tagline, link. */

/**
 * `wrapClassName`: kích thước ô bao (vd 'h-full' để ảnh lấp đầy ô cha); `className`: khung ảnh (tỷ lệ / chiều cao);
 * `innerClassName`: lớp hiệu ứng rê chuột (vd làm mờ ảnh bên cạnh); `image.caption`: chú thích trượt lên khi rê chuột.
 */
export function StoryImage({ image, className = '', wrapClassName = '', innerClassName = '', strength, scaleFrom, delay = 0, eager }) {
  const img = useSiteImages();
  if (!image) return null;
  return (
    <ScrollReveal delay={delay} y={60} className={wrapClassName}>
      <div className={`group/story relative h-full w-full ${innerClassName}`}>
        <ParallaxImage src={img(image.slot)} alt={image.alt || ''} className={className} strength={strength} scaleFrom={scaleFrom} eager={eager} />
        {image.caption && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 sm:p-5 bg-gradient-to-t from-black/45 to-transparent text-white
            flex items-end justify-between gap-3 text-[11px] uppercase tracking-[0.1em]
            md:opacity-0 md:translate-y-3 md:group-hover/story:opacity-100 md:group-hover/story:translate-y-0 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
            <span>{image.caption}</span>
            {image.index && <span className="tabular-nums">{image.index}</span>}
          </div>
        )}
      </div>
    </ScrollReveal>
  );
}

/** Khung 1 section Storytelling cao bằng màn hình (trang cuộn liên tục, không chia trang). */
export const PAGE = 'relative h-[100svh] min-h-[560px] overflow-hidden';

/** Tiêu đề lớn: từng từ trồi lên khi vào màn hình (MaskText), chạy lại khi cuộn ra / vào. */
export function StoryTitle({ children, className = '', tone = 'dark', delay = 0 }) {
  if (!children) return null;
  return (
    <h2 className={`${display.className} uppercase leading-[0.92] tracking-[-0.01em] text-balance ${tone === 'light' ? 'text-white' : 'text-[#111]'} ${className}`}>
      <MaskText text={children} delay={delay} />
    </h2>
  );
}

export function StoryTagline({ children, className = '', tone = 'dark' }) {
  if (!children) return null;
  return (
    <p className={`${display.className} italic text-[18px] sm:text-[20px] ${tone === 'light' ? 'text-white/85' : 'text-[#3A3A3A]'} ${className}`}>
      {children}
    </p>
  );
}

export function StoryLink({ href, label, tone = 'dark', className = '' }) {
  if (!href || !label) return null;
  return (
    <Link href={href}
      className={`group/link relative inline-flex items-center text-[12px] uppercase tracking-[0.08em] pb-1.5 ${tone === 'light' ? 'text-white' : 'text-[#111]'} ${className}`}>
      {label}
      {/* gạch chân: rê chuột → chạy hết ra phải rồi vẽ lại từ trái */}
      <span aria-hidden className={`link-line absolute left-0 bottom-0 h-px w-full ${tone === 'light' ? 'bg-white' : 'bg-[#111]'}`} />
    </Link>
  );
}

/** Nền section: 'white' | 'stone' (xám ấm) | 'ink' (gần đen, chữ trắng). */
export const SURFACE = {
  white: 'bg-white',
  stone: 'bg-[#E8E5DF]',
  ink: 'bg-[#141414]',
};
export const toneOf = (surface) => (surface === 'ink' ? 'light' : 'dark');
