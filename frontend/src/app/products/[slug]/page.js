import { pageTitle } from '@/i18n/server';
import ProductDetailPage from '@/components/pages/ProductDetailPage';

export const generateMetadata = pageTitle('meta.product');

export default function Page() {
  return <ProductDetailPage />;
}
