"use client";
import Link from 'next/link';
import { motion } from 'framer-motion';
import useReducedMotionSafe from '@/components/motion/useReducedMotionSafe';
import { useT } from '@/i18n/LanguageProvider';
import { display } from '@/components/home/fonts';
import HomeEndLinks from '@/components/home/HomeEndLinks';

/**
 * THE NEW — màn KẾT THÚC của trang chủ: tiêu đề lớn, "Cuộn xuống" + thanh kẻ có đoạn đen chạy xuống, phía dưới là
 * bản tin, mạng xã hội và link pháp lý. Bấm tiêu đề (hoặc kéo tiếp khi đã ở cuối trang, xem HomePage) → sang `href`
 * (trang Fashion Storytelling). Điện thoại: khối co theo nội dung (không ép cao bằng màn hình) cho đỡ trống. Hiện dần khi vào màn hình; giảm chuyển động → hiện sẵn, đứng yên.
 */
const MotionLink = motion.create(Link);

export default function TheNewSection({ title, cue, href }) {
  const { t } = useT();
  title = title ?? t('homeEnd.title');
  cue = cue ?? t('homeEnd.scrollCue');
  const reduce = useReducedMotionSafe();
  const reveal = reduce
    ? { initial: false, animate: { opacity: 1, y: 0, scale: 1 }, transition: { duration: 0 } } // hiện rõ ngay
    : { initial: { opacity: 0, y: 28, scale: 0.97 }, whileInView: { opacity: 1, y: 0, scale: 1 }, viewport: { amount: 0.5 },
        transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } };

  return (
    <section id="the-new" aria-label={title} className="sm:min-h-[100svh] flex flex-col items-center sm:justify-between px-3 sm:px-6 pt-[10vh] sm:pt-[16vh] pb-6 sm:pb-10 bg-white text-center">
      <MotionLink href={href} {...reveal}
        className="group flex flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#111]">
        <span className={`${display.className} text-[32px] sm:text-[56px] lg:text-[64px] leading-none tracking-[-0.01em] text-[#111] transition-opacity group-hover:opacity-70`}>
          {title}
        </span>
        <span className="mt-3 sm:mt-5 text-[10px] sm:text-[13px] uppercase tracking-[0.04em] text-[#111]">{cue}</span>
        {/* Thanh nền nhạt đứng yên, 1 đoạn đen chạy từ trên xuống dưới bên trong, lặp lại */}
        <span aria-hidden="true" className="scroll-cue relative mt-6 sm:mt-8 block h-[12vh] min-h-[72px] sm:h-[24vh] sm:min-h-[110px] w-px overflow-hidden bg-[#E5E5E5]">
          <span className="absolute inset-x-0 top-0 block h-[60%] bg-[#111]" />
        </span>
      </MotionLink>
      <HomeEndLinks className="mt-16 sm:mt-14" />
      <style>{`
        .scroll-cue > span { animation: scroll-cue 1.8s cubic-bezier(0.65, 0, 0.35, 1) infinite; }
        @keyframes scroll-cue { 0% { transform: translateY(-100%); } 100% { transform: translateY(170%); } }
        @media (prefers-reduced-motion: reduce) { .scroll-cue > span { animation: none; transform: none; } }
      `}</style>
    </section>
  );
}
