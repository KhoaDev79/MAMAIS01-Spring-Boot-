"use client";
import ScrollReveal from '@/components/motion/ScrollReveal';
import { StoryImage, StoryTitle, StoryTagline, StoryLink, SURFACE, toneOf, PAGE } from './StoryParts';

/**
 * 7 kiểu bố cục ảnh tĩnh của Fashion Storytelling (trang cuộn liên tục; mỗi section cao bằng 1 màn hình — PAGE).
 * Mỗi component chỉ nhận dữ liệu (1 mục trong HOME_STORY) và lo phần hiển thị. Bố cục "động" ở StoryFeatures.
 * Chung: `surface` (nền), `title`, `tagline`, `link` { href, label }, `images` [{ slot, alt }].
 */

const PAD = 'px-4 sm:px-8 lg:px-14';
const FILL = 'h-full w-full';          // khung ảnh lấp đầy ô
const CELL = 'min-h-0 min-w-0';        // ô lưới / flex được co, ảnh không đẩy trang dài ra
const DIM = 'cimg transition-opacity duration-500 ease-out'; // ảnh collage (mờ khi rê ảnh khác)

/** A · Ảnh tràn cả trang, tiêu đề lớn đè góc dưới. */
export function FullWidthBanner({ s }) {
  return (
    <section className={`${PAGE} ${SURFACE[s.surface || 'ink']}`}>
      <StoryImage image={s.images[0]} wrapClassName="absolute inset-0" className={FILL} sizes="100vw" />
      <div className={`absolute inset-x-0 bottom-0 ${PAD} pb-10 sm:pb-14 pt-32 bg-gradient-to-t from-black/50 to-transparent`}>
        <ScrollReveal>
          <StoryTitle tone="light" className="text-[36px] sm:text-[56px] lg:text-[72px]">{s.title}</StoryTitle>
          <StoryTagline tone="light" className="mt-2">{s.tagline}</StoryTagline>
        </ScrollReveal>
      </div>
    </section>
  );
}

/** B · Ảnh gần toàn trang (chừa viền), chú thích ở dải dưới. */
export function FullScreenImage({ s }) {
  const tone = toneOf(s.surface);
  return (
    <section className={`${PAGE} ${SURFACE[s.surface || 'white']} flex flex-col ${PAD} pt-14 pb-5`}>
      <StoryImage image={s.images[0]} wrapClassName={`flex-1 ${CELL}`} className={FILL} strength={10} />
      <div className="pt-4 flex flex-wrap items-baseline justify-between gap-2">
        <ScrollReveal><p className={`text-[12px] uppercase tracking-[0.06em] ${tone === 'light' ? 'text-white' : 'text-[#111]'}`}>{s.title}</p></ScrollReveal>
        <ScrollReveal delay={0.1}><StoryTagline tone={tone} className="!text-[15px]">{s.tagline}</StoryTagline></ScrollReveal>
      </div>
    </section>
  );
}

/** C · Hai ảnh cạnh nhau (điện thoại: trên / dưới); `ratio` 'equal' | 'wide-left' | 'wide-right'. */
export function SplitBanner({ s }) {
  const cols = s.ratio === 'wide-left' ? 'md:grid-cols-[7fr_5fr]' : s.ratio === 'wide-right' ? 'md:grid-cols-[5fr_7fr]' : 'md:grid-cols-2';
  const tone = toneOf(s.surface);
  return (
    <section className={`${PAGE} ${SURFACE[s.surface || 'white']} flex flex-col ${PAD} pt-14 pb-6`}>
      <div className={`flex-1 ${CELL} grid grid-rows-2 md:grid-rows-1 grid-cols-1 ${cols} gap-3 sm:gap-6`}>
        <StoryImage image={s.images[0]} wrapClassName={CELL} className={FILL} />
        <StoryImage image={s.images[1]} wrapClassName={`${CELL} md:pt-[12vh]`} className={FILL} delay={0.15} />
      </div>
      <ScrollReveal className="pt-4 flex flex-wrap items-end justify-between gap-3">
        <StoryTitle tone={tone} className="text-[26px] sm:text-[36px]">{s.title}</StoryTitle>
        <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} />
      </ScrollReveal>
    </section>
  );
}

/** D · Bất đối xứng: ảnh lớn cao trọn trang + cột chữ và ảnh nhỏ lệch tầng; `side` = phía ảnh lớn. */
export function AsymmetricGallery({ s }) {
  const right = s.side === 'right';
  const tone = toneOf(s.surface);
  return (
    <section className={`${PAGE} ${SURFACE[s.surface || 'white']} ${PAD} pt-14 pb-6`}>
      <div className="h-full grid grid-rows-[3fr_2fr] md:grid-rows-1 md:grid-cols-12 gap-4 sm:gap-6">
        <StoryImage image={s.images[0]} wrapClassName={`${CELL} md:col-span-7 ${right ? 'md:order-2' : ''}`} className={FILL} />
        <div className={`${CELL} md:col-span-5 grid grid-cols-2 md:grid-cols-1 md:grid-rows-[auto_1fr] gap-4 sm:gap-8 ${right ? 'md:order-1' : ''}`}>
          <ScrollReveal className={`self-end md:self-start ${right ? 'md:pr-6' : 'md:pl-6'}`}>
            <StoryTitle tone={tone} className="text-[22px] sm:text-[36px]">{s.title}</StoryTitle>
            <StoryTagline tone={tone} className="mt-3 max-w-[30ch] !text-[15px] sm:!text-[20px]">{s.tagline}</StoryTagline>
            <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} className="mt-5" />
          </ScrollReveal>
          <StoryImage image={s.images[1]} wrapClassName={`${CELL} md:w-[68%] ${right ? '' : 'md:justify-self-end'}`} className={FILL} delay={0.2} strength={12} />
        </div>
      </div>
    </section>
  );
}

/** F · Editorial: tiêu đề cực lớn + tagline bên trái, ảnh dọc cao trọn trang bên phải. */
export function EditorialSection({ s }) {
  const tone = toneOf(s.surface);
  return (
    <section className={`${PAGE} ${SURFACE[s.surface || 'white']} ${PAD} pt-14 pb-6`}>
      <div className="h-full grid grid-rows-[auto_1fr] md:grid-rows-1 md:grid-cols-12 gap-6">
        <ScrollReveal className="md:col-span-6 md:self-center">
          <p className="text-[12px] uppercase tracking-[0.08em] text-[#6B6B6B] mb-4">{s.kicker}</p>
          <StoryTitle tone={tone} className="text-[40px] sm:text-[60px] lg:text-[80px]">{s.title}</StoryTitle>
          <StoryTagline tone={tone} className="mt-5 max-w-[30ch]">{s.tagline}</StoryTagline>
          <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} className="mt-6 md:mt-10" />
        </ScrollReveal>
        <StoryImage image={s.images[0]} wrapClassName={`${CELL} md:col-span-5 md:col-start-8`} className={FILL} delay={0.15} />
      </div>
    </section>
  );
}

/** E · Collage: 4 ảnh khác kích thước trong 1 trang. */
export function ImageCollage({ s }) {
  const tone = toneOf(s.surface);
  const [a, b, c, d] = s.images;
  return (
    <section className={`${PAGE} ${SURFACE[s.surface || 'white']} flex flex-col ${PAD} pt-14 pb-6`}>
      <ScrollReveal className="pb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <StoryTitle tone={tone} className="text-[28px] sm:text-[40px]">{s.title}</StoryTitle>
          <StoryTagline tone={tone} className="mt-1 !text-[15px] sm:!text-[18px]">{s.tagline}</StoryTagline>
        </div>
        <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} />
      </ScrollReveal>
      {/* rê vào 1 ảnh → các ảnh còn lại mờ đi, ảnh đó hiện chú thích */}
      <div className={`flex-1 ${CELL} grid grid-cols-2 grid-rows-2 md:grid-cols-12 md:grid-rows-6 gap-3 sm:gap-5 md:[&:has(.cimg:hover)_.cimg:not(:hover)]:opacity-35`}>
        <StoryImage image={a} wrapClassName={`${CELL} md:col-span-5 md:row-span-6`} innerClassName={DIM} className={FILL} />
        <StoryImage image={b} wrapClassName={`${CELL} md:col-span-4 md:row-start-2 md:row-span-5`} innerClassName={DIM} className={FILL} delay={0.1} />
        <StoryImage image={c} wrapClassName={`${CELL} md:col-span-3 md:row-span-3`} innerClassName={DIM} className={FILL} delay={0.2} />
        <StoryImage image={d} wrapClassName={`${CELL} md:col-span-3 md:col-start-10 md:row-start-4 md:row-span-3`} innerClassName={DIM} className={FILL} delay={0.3} />
      </div>
    </section>
  );
}

/** G · Chồng lấn: ảnh nền lớn + ảnh nhỏ đè lệch góc (trượt khác tốc độ), chữ ở góc đối diện. */
export function OverlappingImageSection({ s }) {
  const tone = toneOf(s.surface);
  return (
    <section className={`${PAGE} ${SURFACE[s.surface || 'white']} ${PAD} pt-14 pb-6`}>
      <div className="relative h-full">
        <StoryImage image={s.images[0]} wrapClassName="absolute top-0 right-0 h-[70%] md:h-full w-full md:w-[66%]" className={FILL} strength={6} />
        <StoryImage image={s.images[1]} wrapClassName="absolute right-[4%] md:right-auto md:left-[22%] bottom-[16%] md:bottom-[8%] z-10 h-[38%] md:h-[60%] aspect-[3/4] shadow-2xl"
          className={FILL} delay={0.2} strength={14} />
        <ScrollReveal className="absolute left-0 bottom-0 max-w-[52%] md:bottom-auto md:top-[8%] md:max-w-[30%] z-20">
          <StoryTitle tone={tone} className="text-[28px] sm:text-[40px]">{s.title}</StoryTitle>
          <StoryTagline tone={tone} className="mt-2 !text-[15px] sm:!text-[20px]">{s.tagline}</StoryTagline>
          <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} className="mt-5" />
        </ScrollReveal>
      </div>
    </section>
  );
}
