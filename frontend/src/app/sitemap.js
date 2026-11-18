import { fetchBackend, SITE_URL } from '@/lib/serverApi';

/** sitemap.xml cho Google: các trang công khai + mọi sản phẩm đang bán. Làm mới mỗi giờ. */
export const revalidate = 3600;

async function allProducts() {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const data = await fetchBackend(`/products?limit=100&page=${page}`, 3600);
    if (!data?.products?.length) break;
    out.push(...data.products.filter((p) => p.slug && p.isActive !== false));
    if (page >= (data.pagination?.pages || 1)) break;
  }
  return out;
}

export default async function sitemap() {
  const pages = [
    { path: '', priority: 1, changeFrequency: 'weekly' },
    { path: '/shop', priority: 0.9, changeFrequency: 'daily' },
    { path: '/collections', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/the-new', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/help', priority: 0.5, changeFrequency: 'monthly' },
    { path: '/contact', priority: 0.4, changeFrequency: 'yearly' },
    { path: '/social', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' },
  ].map(({ path, ...rest }) => ({ url: `${SITE_URL}${path}`, ...rest }));

  const products = (await allProducts()).map((p) => ({
    url: `${SITE_URL}/products/${p.slug}`,
    lastModified: p.updatedAt ? new Date(p.updatedAt) : undefined,
    changeFrequency: 'weekly',
    priority: 0.8,
    images: p.images?.length ? [p.images[0]] : undefined,
  }));

  return [...pages, ...products];
}
