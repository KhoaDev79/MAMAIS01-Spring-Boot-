import { ProductDetailSkeleton } from '@/components/ui/Skeleton';

// Server đang hỏi backend sản phẩm có tồn tại không → hiện khung xương ngay khi bấm vào sản phẩm
export default function Loading() {
  return <ProductDetailSkeleton />;
}
