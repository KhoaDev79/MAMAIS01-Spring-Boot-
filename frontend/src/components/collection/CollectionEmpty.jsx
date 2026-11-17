"use client";
import Link from 'next/link';
import { collectionHref } from '@/lib/collections';

/**
 * Không có sản phẩm nào để hiện. Đang xem bộ sưu tập (không bật bộ lọc nào khác): mời xem tất cả sản phẩm và các bộ
 * sưu tập khác. Còn lại (tìm kiếm / bộ lọc): gợi ý xóa bộ lọc.
 */
export default function CollectionEmpty({ inCollection, searchTerm, others = [], onClear }) {
  const link = 'text-[12px] uppercase tracking-[0.08em] text-[#111] underline underline-offset-4 hover:text-[#6B6B6B] transition-colors';
  return (
    <div className="px-4 sm:px-8 lg:px-12 py-24 sm:py-32 text-center">
      <p className="text-[13px] sm:text-[14px] uppercase tracking-[0.06em] text-[#111]">
        {inCollection ? 'Bộ sưu tập đang được cập nhật' : 'Không tìm thấy sản phẩm'}
      </p>
      <p className="mt-3 text-[13px] text-[#6B6B6B] max-w-[52ch] mx-auto">
        {inCollection
          ? 'Các thiết kế của bộ sưu tập này sẽ sớm có mặt. Trong lúc chờ, bạn có thể xem các sản phẩm khác của MAMAIS01.'
          : searchTerm
            ? `Không có sản phẩm phù hợp với “${searchTerm}”. Thử mô tả khác, ví dụ “áo khoác đen”, “đồ đi biển”.`
            : 'Thử bỏ bớt bộ lọc để xem thêm sản phẩm.'}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-3">
        {inCollection
          ? <Link href="/shop" className={link}>Xem tất cả sản phẩm</Link>
          : <button type="button" onClick={onClear} className={link}>Xóa bộ lọc</button>}
        {inCollection && <Link href="/collections" className={link}>Tất cả bộ sưu tập</Link>}
      </div>
      {inCollection && others.length > 0 && (
        <nav aria-label="Bộ sưu tập khác" className="mt-12 flex flex-wrap justify-center gap-x-6 gap-y-2">
          {others.slice(0, 6).map((c) => (
            <Link key={c._id} href={collectionHref(c)} className="text-[11px] uppercase tracking-[0.08em] text-[#6B6B6B] hover:text-[#111] transition-colors">
              {c.title}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
