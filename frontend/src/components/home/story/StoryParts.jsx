"use client";
import Link from 'next/link';
import { useSiteImages } from '@/lib/siteImages';
import ParallaxImage from '@/components/motion/ParallaxImage';
import ScrollReveal from '@/components/motion/ScrollReveal';
import { display } from '@/components/home/fonts';

/** Phần dùng chung của các section Storytelling: ảnh (theo ô ảnh), tiêu đề, tagline, link. */

/** `wrapClassName`: kích thước ô bao (vd 'h-full' để ảnh lấp đầy ô cha); `className`: khung ảnh (tỷ lệ / chiều cao). */
export function StoryImage({ image, className = '', wrapClassName = '', strength, scaleFrom, delay = 0 }) {
  const img = useSiteImages();
  if (!image) return null;
  return (
    <ScrollReveal delay={delay} y={60} className={wrapClassName}>
      <ParallaxImage src={img(image.slot)} alt={image.alt || ''} className={className} strength={strength} scaleFrom={scaleFrom} />
    </ScrollReveal>
  );
}

/** Khung 1 "trang" Storytelling: đúng 1 màn hình; `.snap-page` = 1 trang của usePagedScroll (StoryPage). */
export const PAGE = 'snap-page relative h-[100svh] min-h-[560px] overflow-hidden';

export function StoryTitle({ children, className = '', tone = 'dark' }) {
  if (!children) return null;
  return (
    <h2 className={`${display.className} uppercase leading-[0.92] tracking-[-0.01em] text-balance ${tone === 'light' ? 'text-white' : 'text-[#111]'} ${className}`}>
      {children}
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
      className={`inline-block text-[12px] uppercase tracking-[0.06em] border-b pb-1 transition-opacity hover:opacity-60 ${tone === 'light' ? 'text-white border-white' : 'text-[#111] border-[#111]'} ${className}`}>
      {label}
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
