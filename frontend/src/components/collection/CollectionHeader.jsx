"use client";
import Link from 'next/link';
import { useT } from '@/i18n/LanguageProvider';
import { motion } from 'framer-motion';
import useReducedMotionSafe from '@/components/motion/useReducedMotionSafe';
import { display } from '@/components/home/fonts';
import { collectionHref } from '@/lib/collections';
import SiteImage from '@/components/ui/SiteImage';

/**
 * Đầu trang 1 bộ sưu tập (/shop?collection=…): ảnh bìa của bộ sưu tập tràn màn hình, tên lớn chữ có chân đè góc dưới,
 * đường dẫn Collections / tên, số sản phẩm và link sang bộ sưu tập trước / sau (theo thứ tự admin đặt).
 * Chiều cao cố định → không xô lệch khi dữ liệu về. Không có mô tả vì dữ liệu bộ sưu tập chưa có trường này.
 */
export default function CollectionHeader({ collection, collections = [], total, loading }) {
  const { t } = useT();
  const reduce = useReducedMotionSafe();
  const i = collection ? collections.findIndex((c) => c._id === collection._id) : -1;
  const prev = i > 0 ? collections[i - 1] : null;
  const next = i >= 0 && i < collections.length - 1 ? collections[i + 1] : null;
  const title = collection?.title || (collections.length ? t('collections.label') : '');

  return (
    <section aria-label={title || t('collections.label')} className="relative h-[72svh] min-h-[480px] overflow-hidden bg-[#1A1A1A]">
      {collection?.imageUrl && (
        <motion.div
          key={collection._id}
          className="absolute inset-0"
          initial={reduce ? false : { scale: 1.08, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <SiteImage src={collection.imageUrl} alt={collection.title} fill sizes="100vw" preload className="object-cover" />
        </motion.div>
      )}
      {/* tối dần xuống dưới để chữ trắng luôn đọc được; trên cùng cho thanh menu */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/30" />

      <div className="absolute inset-x-0 bottom-0 px-4 sm:px-8 lg:px-12 pb-8 sm:pb-12 text-white">
        <nav aria-label={t('collections.breadcrumb')} className="text-[11px] sm:text-[12px] uppercase tracking-[0.12em] text-white/75">
          <Link href="/collections" className="hover:text-white transition-colors">{t('collections.breadcrumbRoot')}</Link>
          <span className="mx-2" aria-hidden>/</span>
          <span aria-current="page" className="text-white">{title}</span>
        </nav>

        <motion.h1
          key={title}
          className={`${display.className} mt-3 uppercase leading-[0.9] tracking-[-0.01em] text-[44px] sm:text-[80px] lg:text-[112px] break-words`}
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
        >
          {title || ' '}
        </motion.h1>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 text-[11px] sm:text-[12px] uppercase tracking-[0.1em]">
          <p className="text-white/85 tabular-nums">{loading ? ' ' : t('collections.count', { n: total })}</p>
          {(prev || next) && (
            <div className="flex gap-6">
              {prev && <Link href={collectionHref(prev)} className="text-white/75 hover:text-white transition-colors">← {prev.title}</Link>}
              {next && <Link href={collectionHref(next)} className="text-white/75 hover:text-white transition-colors">{next.title} →</Link>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
