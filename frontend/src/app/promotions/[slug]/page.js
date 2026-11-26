import { cache } from 'react';
import { fetchBackendFreshResult } from '@/lib/serverApi';
import PromotionPage from '@/components/pages/PromotionPage';

/** Lấy chương trình 1 LẦN mỗi lượt mở trang (metadata + trang dùng chung). Không lưu đệm: hết giờ là biến mất ngay. */
const getPromotion = cache((slug) => fetchBackendFreshResult(`/promotions/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const promo = (await getPromotion(slug)).data?.promotion;
  if (!promo) return { title: 'MAMAÉ Atelier', robots: { index: false } };
  const title = `${promo.name} — MAMAÉ Atelier`;
  const description = promo.headline || promo.description || promo.name;
  const images = promo.bannerUrl ? [{ url: promo.bannerUrl, alt: promo.name }] : [];
  return {
    title,
    description,
    alternates: { canonical: `/promotions/${slug}` },
    openGraph: { title, description, images, type: 'website', siteName: 'MAMAÉ Atelier' },
  };
}

/**
 * Trang chương trình khuyến mãi: banner, tên, mô tả, thời gian, sản phẩm với giá gốc / giá sau giảm / % tiết kiệm.
 * Chương trình chưa chạy / đã kết thúc → thông báo kết thúc (không còn giá khuyến mãi).
 * `?discount=50`: lọc sẵn các món giảm 50% (bấm từ menu chương trình trên thanh điều hướng).
 * `?preview=<id>`: admin xem trước chương trình ở mọi trạng thái (trình duyệt gọi API admin bằng phiên đăng nhập).
 */
export default async function Page({ params, searchParams }) {
  const { slug } = await params;
  const { preview, discount } = await searchParams;
  const { status, data } = preview ? { status: 0, data: null } : await getPromotion(slug);
  return (
    <PromotionPage
      // key: bấm mức giảm khác trên menu (cùng trang) → dựng lại trang với bộ lọc mới
      key={`${slug}:${discount || ''}`}
      slug={slug}
      initialDiscount={/^\d+(,\d+)*$/.test(discount || '') ? discount : ''}
      previewId={preview || null}
      initial={data}
      initialStatus={status}
    />
  );
}
