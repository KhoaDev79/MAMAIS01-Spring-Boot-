"use client";
import SiteImage from '@/components/ui/SiteImage';
import { useSiteImages, isVideoUrl, videoPoster } from '@/lib/siteImages';

/**
 * Phần dùng chung của các khối trang nội dung (The New, Trang chủ) — phong cách lookbook tối giản:
 * ảnh ghép sát nhau; dưới ảnh là 1 dải chữ nhỏ (danh sách đánh số bên trái, mô tả bên phải).
 * 1 font đơn cách (storyMono, gắn ở PageBlocks), 1 cỡ chữ nhỏ.
 */

/** Lề chữ 2 bên. */
export const PAD = 'px-3 sm:px-5';
/** Cỡ chữ duy nhất. */
export const TEXT = 'text-[10px] sm:text-[12px] leading-[1.75] tracking-[0.02em]';

/** Số thứ tự 3 chữ số: 001, 002… */
export const pad3 = (n) => String(n).padStart(3, '0');

/** Đường dẫn của 1 ảnh: ảnh admin tải lên (url) hoặc ô ảnh mặc định (slot, ảnh dự phòng ở lib/siteImages.js). */
export function useMediaSrc() {
  const img = useSiteImages();
  return (m) => (m ? m.url || (m.slot ? img(m.slot) : '') : '');
}

/** Ảnh / video phủ kín khung (khung do nơi dùng quyết định: tỷ lệ / chiều cao). Video: tự phát, tắt tiếng, lặp lại. */
export function Media({ media, sizes = '100vw', preload = false, className = '', alt = '' }) {
  const srcOf = useMediaSrc();
  const src = srcOf(media);
  return (
    <div className={`relative overflow-hidden bg-[#EFEDE9] ${className}`}>
      {src && (isVideoUrl(src) ? (
        <video key={src} src={src} poster={videoPoster(src)} autoPlay muted loop playsInline preload={preload ? 'auto' : 'metadata'}
          aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <SiteImage src={src} alt={media?.caption || alt} fill sizes={sizes} preload={preload} className="object-cover" />
      ))}
    </div>
  );
}

/** Dải chữ: trái = các dòng VIẾT HOA (vd "001 - LOOK 01"); phải = các dòng mô tả (canh phải trên máy tính). */
export function Strip({ left = [], right = [], className = '' }) {
  const rows = left.filter(Boolean);
  const notes = right.filter(Boolean);
  if (!rows.length && !notes.length) return null;
  return (
    <div className={`${PAD} ${TEXT} py-4 sm:py-5 grid grid-cols-[auto_1fr] md:grid-cols-2 gap-4 md:gap-10 text-[#111] ${className}`}>
      <ul className="uppercase">{rows.map((r, i) => <li key={i}>{r}</li>)}</ul>
      {notes.length > 0 && <div className="text-right text-[#3A3A3A]">{notes.map((t, i) => <p key={i}>{t}</p>)}</div>}
    </div>
  );
}

/** "KICKER — TITLE". */
export const heading = (s) => [s.kicker, s.title].filter(Boolean).join(' — ');
const numbered = (labels) => labels.filter(Boolean).map((t, i) => `${pad3(i + 1)} - ${t}`);

/**
 * Dải chữ chuẩn của 1 khối: danh sách đánh số = chú thích ảnh (nếu có) hoặc `items`.
 * Có danh sách → tiêu đề sang cột phải; không có → tiêu đề nằm bên trái.
 */
export function BlockStrip({ s, captions = false, className = '' }) {
  const fromMedia = captions ? (s.media || []).map((m) => m.caption).filter(Boolean) : [];
  const list = numbered(fromMedia.length ? fromMedia : s.items || []);
  const right = [s.tagline, ...(s.notes || [])];
  return list.length
    ? <Strip left={list} right={[heading(s), ...right]} className={className} />
    : <Strip left={[heading(s)]} right={right} className={className} />;
}
