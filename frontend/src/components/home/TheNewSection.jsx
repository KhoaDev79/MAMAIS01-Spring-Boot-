"use client";
import { motion, useReducedMotion } from 'framer-motion';
import { display } from '@/components/home/fonts';
import HomeEndLinks from '@/components/home/HomeEndLinks';

/**
 * THE NEW — section cuối của phần trang chủ, màn chuyển tiếp sang Fashion Storytelling (cùng 1 trang, không route mới).
 * Một màn hình trắng: tiêu đề lớn, "Cuộn xuống" + thanh kẻ có đoạn đen chạy xuống (bấm → cuộn mượt tới `targetId`),
 * phía dưới là bản tin, mạng xã hội và link pháp lý. Cuộn tiếp là vào Fashion Storytelling.
 * Hiện dần khi vào màn hình (chạy ngược khi cuộn lên); không khóa cuộn. Giảm chuyển động → hiện sẵn, đứng yên.
 */
export default function TheNewSection({ title = 'THE NEW', cue = 'Cuộn xuống', targetId }) {
  const reduce = useReducedMotion();
  const goNext = () => {
    const el = targetId && document.getElementById(targetId);
    if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  const reveal = reduce
    ? {}
    : { initial: { opacity: 0, y: 28, scale: 0.97 }, whileInView: { opacity: 1, y: 0, scale: 1 }, viewport: { amount: 0.5 },
        transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } };

  return (
    <section aria-label={title} className="min-h-screen flex flex-col items-center justify-between px-6 pt-[16vh] pb-10 bg-white text-center">
      <motion.button type="button" onClick={goNext} {...reveal}
        className="group flex flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#111]">
        <span className={`${display.className} text-[44px] sm:text-[56px] lg:text-[64px] leading-none tracking-[-0.01em] text-[#111] transition-opacity group-hover:opacity-70`}>
          {title}
        </span>
        <span className="mt-5 text-[12px] sm:text-[13px] uppercase tracking-[0.04em] text-[#111]">{cue}</span>
        {/* Thanh nền nhạt đứng yên, 1 đoạn đen chạy từ trên xuống dưới bên trong, lặp lại */}
        <span aria-hidden="true" className="scroll-cue relative mt-8 block h-[24vh] min-h-[110px] w-px overflow-hidden bg-[#E5E5E5]">
          <span className="absolute inset-x-0 top-0 block h-[60%] bg-[#111]" />
        </span>
      </motion.button>
      <HomeEndLinks className="mt-14" />
      <style>{`
        .scroll-cue > span { animation: scroll-cue 1.8s cubic-bezier(0.65, 0, 0.35, 1) infinite; }
        @keyframes scroll-cue { 0% { transform: translateY(-100%); } 100% { transform: translateY(170%); } }
        @media (prefers-reduced-motion: reduce) { .scroll-cue > span { animation: none; transform: none; } }
      `}</style>
    </section>
  );
}
