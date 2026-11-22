import { getServerLang } from '@/i18n/server';
import { translate } from '@/i18n/translate';
import { notFound } from 'next/navigation';
import { fetchBackend, fetchBackendResult } from '@/lib/serverApi';
import ProductDetailPage from '@/components/pages/ProductDetailPage';

/** "- 2-WAY 100% COTTON\n- BIG - BOXY" → "2-WAY 100% COTTON · BIG - BOXY" (mô tả ngắn cho Google / khung chia sẻ). */
const summarize = (text = '') => {
  const s = text.split('\n').map((l) => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean).join(' · ');
  return s.length > 160 ? `${s.slice(0, 157).trimEnd()}…` : s;
};

/**
 * Tiêu đề, mô tả, ảnh của sản phẩm có sẵn ngay trong HTML server trả về → chia sẻ link qua Facebook / Zalo / Messenger
 * hiện ảnh + tên sản phẩm, Google đọc được tên sản phẩm. Không lấy được sản phẩm → tiêu đề chung.
 */
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const lang = await getServerLang();
  const product = (await fetchBackend(`/products/slug/${encodeURIComponent(slug)}`))?.product;
  if (!product || product.isActive === false) return { title: `${translate(lang, 'meta.product')} — MAMAÉ Atelier` };

  const title = `${product.name} — MAMAÉ Atelier`;
  const description = summarize(product.description) || product.name;
  const images = (product.images || []).slice(0, 1).map((url) => ({ url, alt: product.name }));
  return {
    title,
    description,
    alternates: { canonical: `/products/${slug}` },
    openGraph: { title, description, images, type: 'website', siteName: 'MAMAÉ Atelier' },
    twitter: { card: images.length ? 'summary_large_image' : 'summary', title, description, images: images.map((i) => i.url) },
  };
}

/** Sản phẩm không tồn tại (backend trả 404) → trang 404 chuẩn (mã 404 cho Google). Backend lỗi → vẫn vẽ trang như cũ. */
export default async function Page({ params }) {
  const { slug } = await params;
  const { status } = await fetchBackendResult(`/products/slug/${encodeURIComponent(slug)}`);
  if (status === 404) notFound();
  return <ProductDetailPage />;
}
