"use client";
import Link from 'next/link';
import { usePromotions, promotionHref, marqueeText } from '@/lib/promotions';
import { useT } from '@/i18n/LanguageProvider';
import styles from './PromoMarquee.module.css';

/** Số lần lặp chữ trong MỖI đoạn màu: đủ dài để 1 đoạn phủ kín màn hình rộng (≥ 2560px). */
const COPIES = 14;

/**
 * 1 đoạn màu: nền (đen / đỏ) + chữ lặp lại. Mỗi ô chữ chứa CẢ 2 nội dung chồng lên nhau trong 1 ô lưới (nội dung kia
 * ẩn) → ô rộng bằng chữ DÀI HƠN → đoạn đen và đoạn đỏ rộng bằng nhau, khoảng cách chữ như nhau.
 */
function Segment({ text, other, color, hidden }) {
  return (
    <div className="flex h-full shrink-0 items-center" style={{ backgroundColor: color }} aria-hidden={hidden || undefined}>
      {Array.from({ length: COPIES }, (_, i) => (
        <span key={i} className="grid px-3 sm:px-4 text-center">
          <span className="col-start-1 row-start-1">{text}</span>
          <span className="col-start-1 row-start-1 invisible" aria-hidden="true">{other}</span>
        </span>
      ))}
    </div>
  );
}

/**
 * Thanh chữ chạy trên cùng, phía trên thanh menu (trang chủ, Shop, The New, trang chương trình). Lấy tự động từ chương trình ĐANG
 * CHẠY (trang chương trình → chính chương trình đó; nơi khác → ưu tiên cao nhất). Không có chương trình → không hiện.
 *
 * Như 1 đoàn tàu chạy liên tục: đoạn NỀN ĐEN chở tên / chữ admin nhập ("BLACK FRIDAY") nối liền đoạn NỀN ĐỎ chở mức giảm
 * CAO NHẤT thực có ("UP TO 70% OFF"), rồi lặp lại. Màu đỏ trôi vào màn hình theo chính dòng chữ → đổi màu mượt, không
 * chớp. Rê chuột → dừng. "Giảm chuyển động" → 1 dòng đứng yên, nền đen.
 */
export default function PromoMarquee({ slug }) {
  const { t } = useT();
  const { promotions } = usePromotions();
  const promo = (slug && promotions.find((p) => p.slug === slug)) || promotions[0];
  if (!promo) return null;

  const text = marqueeText(promo, t);
  const offer = promo.maxPercent ? t('promo.marqueeUpTo', { n: promo.maxPercent }) : text;
  const href = promotionHref(promo);
  // 1 lượt = đoạn đen + đoạn đỏ; tốc độ ~ 52 ký tự / giây theo chữ dài hơn
  const longest = Math.max(text.length, offer.length);
  const duration = Math.max(6, Math.round(((longest + 3) * COPIES * 2) / 52));
  const train = (hidden) => (
    <>
      <Segment text={text} other={offer} color="#000000" hidden={hidden} />
      <Segment text={offer} other={text} color="#D0021B" hidden={hidden} />
    </>
  );

  return (
    <Link
      href={href}
      data-nav-solid
      aria-label={offer === text ? text : `${text} — ${offer}`}
      style={{ '--promo-marquee-duration': `${duration}s` }}
      className={`promo-marquee ${styles.root} relative z-10 block h-7 sm:h-8 w-full overflow-hidden bg-[#000000] text-[#FFFFFF] text-[10px] sm:text-[11px] font-normal uppercase tracking-[0.08em] leading-none select-none`}
    >
      {/* Nội dung nhân đôi: chạy hết đúng 1 nửa (-50%) là quay về điểm đầu → vòng lặp liền mạch */}
      <div className={`promo-marquee-track ${styles.track} flex h-full w-max items-stretch whitespace-nowrap`}>
        {train(false)}
        {train(true)}
      </div>
      <div className={`promo-marquee-static ${styles.static} h-full items-center justify-center px-4 text-center`}>
        <span className="truncate">{text}</span>
      </div>
    </Link>
  );
}
