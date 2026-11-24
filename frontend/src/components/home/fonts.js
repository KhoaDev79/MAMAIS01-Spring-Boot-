import { Playfair_Display, IBM_Plex_Mono } from 'next/font/google';

/** Chữ serif kiểu tạp chí thời trang cho tiêu đề trang chủ (THE NEW), đầu trang bộ sưu tập, menu Trợ giúp. */
export const display = Playfair_Display({ subsets: ['latin', 'vietnamese'], weight: ['400'], style: ['normal', 'italic'], display: 'swap' });

/**
 * Riêng trang /the-new (Fashion Storytelling): 1 font chữ đơn cách (monospace) cho toàn bộ chữ trên trang —
 * cỡ nhỏ, gọn kiểu ghi chú lookbook. IBM Plex Mono có đủ dấu tiếng Việt.
 */
export const storyMono = IBM_Plex_Mono({ subsets: ['latin', 'vietnamese'], weight: ['400', '500'], display: 'swap' });
