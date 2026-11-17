import { Playfair_Display, Libre_Bodoni, Be_Vietnam_Pro } from 'next/font/google';

/** Chữ serif kiểu tạp chí thời trang cho tiêu đề trang chủ (THE NEW), đầu trang bộ sưu tập, menu Trợ giúp. */
export const display = Playfair_Display({ subsets: ['latin', 'vietnamese'], weight: ['400'], style: ['normal', 'italic'], display: 'swap' });

/**
 * Riêng trang /the-new (Fashion Storytelling):
 * - storySerif: Bodoni (nét thanh đậm tương phản cao) cho tiêu đề, tagline nghiêng — có đủ dấu tiếng Việt.
 * - storySans: chữ không chân gọn, hiện đại cho nhãn (CHƯƠNG / LOOK / số thứ tự), tên & giá sản phẩm.
 * (Bodoni Moda / DM Sans không có bộ ký tự tiếng Việt nên dùng 2 font cùng phong cách này.)
 */
export const storySerif = Libre_Bodoni({ subsets: ['latin', 'vietnamese'], weight: ['400', '500'], style: ['normal', 'italic'], display: 'swap' });
export const storySans = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['300', '400', '500'], display: 'swap' });
