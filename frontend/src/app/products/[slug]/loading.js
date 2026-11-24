import ProductLoading from '@/components/product/ProductLoading';
import ScrollToTop from '@/components/ui/ScrollToTop';

// Server đang lấy sản phẩm → hiện ngay ở ĐẦU trang: ảnh + tên + giá từ thẻ vừa bấm (nếu có), không thì khung xương
export default function Loading() {
  return (
    <>
      <ScrollToTop />
      <ProductLoading />
    </>
  );
}
