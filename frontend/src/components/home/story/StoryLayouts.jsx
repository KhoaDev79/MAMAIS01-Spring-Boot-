"use client";
import ScrollReveal from '@/components/motion/ScrollReveal';
import { StoryImage, StoryTitle, StoryTagline, StoryLink, SURFACE, toneOf } from './StoryParts';

/**
 * 7 kiểu bố cục Fashion Storytelling. Mỗi component chỉ nhận dữ liệu (1 mục trong HOME_STORY) và lo phần hiển thị.
 * Chung: `surface` (nền), `title`, `tagline`, `link` { href, label }, `images` [{ slot, alt }].
 */

const PAD = 'px-4 sm:px-8 lg:px-14';

/** A · Ảnh tràn ngang, tiêu đề đè lên mép dưới. */
export function FullWidthBanner({ s }) {
  return (
    <section className={`relative ${SURFACE[s.surface || 'white']}`}>
      <StoryImage image={s.images[0]} className="aspect-[4/5] sm:aspect-[16/9]" />
      <div className={`absolute inset-x-0 bottom-0 ${PAD} pb-8 sm:pb-12 bg-gradient-to-t from-black/45 to-transparent pt-24`}>
        <ScrollReveal>
          <StoryTitle tone="light" className="text-[44px] sm:text-[80px] lg:text-[112px]">{s.title}</StoryTitle>
          <StoryTagline tone="light" className="mt-2">{s.tagline}</StoryTagline>
        </ScrollReveal>
      </div>
    </section>
  );
}

/** B · Ảnh gần toàn màn hình, chú thích nhỏ ở góc. */
export function FullScreenImage({ s }) {
  return (
    <section className={SURFACE[s.surface || 'white']}>
      <StoryImage image={s.images[0]} className="h-[92vh] min-h-[520px]" strength={10} />
      {(s.title || s.tagline) && (
        <div className={`${PAD} py-6 flex flex-wrap items-baseline justify-between gap-3`}>
          <ScrollReveal><p className="text-[12px] uppercase tracking-[0.06em] text-[#111]">{s.title}</p></ScrollReveal>
          <ScrollReveal delay={0.1}><StoryTagline className="!text-[15px]">{s.tagline}</StoryTagline></ScrollReveal>
        </div>
      )}
    </section>
  );
}

/** C · Hai ảnh cạnh nhau; `ratio` 'equal' (1:1) hoặc 'wide-left' / 'wide-right' (7:5). */
export function SplitBanner({ s }) {
  const cols = s.ratio === 'wide-left' ? 'md:grid-cols-[7fr_5fr]' : s.ratio === 'wide-right' ? 'md:grid-cols-[5fr_7fr]' : 'md:grid-cols-2';
  const tone = toneOf(s.surface);
  return (
    <section className={`${SURFACE[s.surface || 'white']} ${PAD} py-16 sm:py-24`}>
      <div className={`grid grid-cols-1 ${cols} gap-4 sm:gap-6 items-end`}>
        <StoryImage image={s.images[0]} className="aspect-[4/5]" />
        <StoryImage image={s.images[1]} className="aspect-[4/5] md:aspect-[3/4]" delay={0.15} />
      </div>
      <ScrollReveal className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <StoryTitle tone={tone} className="text-[36px] sm:text-[56px]">{s.title}</StoryTitle>
        <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} />
      </ScrollReveal>
    </section>
  );
}

/** D · Bất đối xứng: 1 ảnh lớn + 1 ảnh nhỏ lệch tầng, chữ ở khoảng trống; `side` 'left' | 'right' = phía ảnh lớn. */
export function AsymmetricGallery({ s }) {
  const right = s.side === 'right';
  const tone = toneOf(s.surface);
  return (
    <section className={`${SURFACE[s.surface || 'white']} ${PAD} py-16 sm:py-28`}>
      <div className="grid grid-cols-12 gap-4 sm:gap-6">
        <div className={`col-span-12 md:col-span-7 ${right ? 'md:order-2' : ''}`}>
          <StoryImage image={s.images[0]} className="aspect-[4/5]" />
        </div>
        <div className={`col-span-12 md:col-span-5 flex flex-col justify-between gap-10 ${right ? 'md:order-1' : ''}`}>
          <ScrollReveal className={right ? 'md:pr-8' : 'md:pl-8'}>
            <StoryTitle tone={tone} className="text-[40px] sm:text-[64px]">{s.title}</StoryTitle>
            <StoryTagline tone={tone} className="mt-4 max-w-[34ch]">{s.tagline}</StoryTagline>
            <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} className="mt-8" />
          </ScrollReveal>
          <div className={`w-[70%] ${right ? 'self-start' : 'self-end'}`}>
            <StoryImage image={s.images[1]} className="aspect-[3/4]" delay={0.2} strength={12} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** F · Editorial: tiêu đề cực lớn chạy ngang, ảnh dọc đặt lệch dưới chữ. */
export function EditorialSection({ s }) {
  const tone = toneOf(s.surface);
  return (
    <section className={`${SURFACE[s.surface || 'white']} ${PAD} py-20 sm:py-32 overflow-hidden`}>
      <ScrollReveal>
        <p className="text-[12px] uppercase tracking-[0.08em] text-[#6B6B6B] mb-6">{s.kicker}</p>
        <StoryTitle tone={tone} className="text-[52px] sm:text-[110px] lg:text-[160px]">{s.title}</StoryTitle>
      </ScrollReveal>
      <div className="mt-10 grid grid-cols-12 gap-4 sm:gap-6 items-start">
        <ScrollReveal className="col-span-12 md:col-span-4 md:pt-24" delay={0.1}>
          <StoryTagline tone={tone} className="max-w-[30ch]">{s.tagline}</StoryTagline>
          <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} className="mt-8" />
        </ScrollReveal>
        <div className="col-span-12 md:col-span-6 md:col-start-6">
          <StoryImage image={s.images[0]} className="aspect-[4/5]" delay={0.15} />
        </div>
      </div>
    </section>
  );
}

/** E · Collage: 4 ảnh khác kích thước, xuất hiện lần lượt. */
export function ImageCollage({ s }) {
  const tone = toneOf(s.surface);
  const [a, b, c, d] = s.images;
  return (
    <section className={`${SURFACE[s.surface || 'white']} ${PAD} py-16 sm:py-28`}>
      <ScrollReveal className="mb-10 sm:mb-16 text-center">
        <StoryTitle tone={tone} className="text-[40px] sm:text-[72px]">{s.title}</StoryTitle>
        <StoryTagline tone={tone} className="mt-3">{s.tagline}</StoryTagline>
      </ScrollReveal>
      <div className="grid grid-cols-6 gap-3 sm:gap-6">
        <div className="col-span-6 md:col-span-3 md:row-span-2"><StoryImage image={a} className="aspect-[4/5]" /></div>
        <div className="col-span-3 md:col-span-2 md:mt-24"><StoryImage image={b} className="aspect-[3/4]" delay={0.1} /></div>
        <div className="col-span-3 md:col-span-1 md:mt-56"><StoryImage image={c} className="aspect-[3/4]" delay={0.2} /></div>
        <div className="col-span-6 md:col-span-2 md:col-start-5"><StoryImage image={d} className="aspect-[4/5]" delay={0.3} /></div>
      </div>
      <ScrollReveal className="mt-10 text-center"><StoryLink href={s.link?.href} label={s.link?.label} tone={tone} /></ScrollReveal>
    </section>
  );
}

/** G · Chồng lấn: ảnh nền lớn + ảnh nhỏ đè lệch góc, trượt khác tốc độ. */
export function OverlappingImageSection({ s }) {
  const tone = toneOf(s.surface);
  return (
    <section className={`${SURFACE[s.surface || 'white']} ${PAD} py-20 sm:py-32`}>
      <div className="relative md:w-[78%] md:ml-auto">
        <StoryImage image={s.images[0]} className="aspect-[4/5] md:aspect-[5/4]" strength={6} />
        <div className="relative md:absolute w-[62%] md:w-[38%] -mt-24 md:mt-0 md:-left-[22%] md:-bottom-16 ml-auto md:ml-0 z-10 shadow-2xl">
          <StoryImage image={s.images[1]} className="aspect-[3/4]" delay={0.2} strength={14} />
        </div>
      </div>
      <ScrollReveal className="mt-16 md:mt-28 md:w-[78%] md:ml-auto">
        <StoryTitle tone={tone} className="text-[40px] sm:text-[72px]">{s.title}</StoryTitle>
        <StoryTagline tone={tone} className="mt-3">{s.tagline}</StoryTagline>
        <StoryLink href={s.link?.href} label={s.link?.label} tone={tone} className="mt-8" />
      </ScrollReveal>
    </section>
  );
}
