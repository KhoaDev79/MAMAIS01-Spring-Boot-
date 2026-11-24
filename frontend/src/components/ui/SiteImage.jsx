import Image from 'next/image';

/** Ảnh lưu trên Cloudinary (ảnh sản phẩm, ảnh website admin tải lên) → Next.js tự thu nhỏ + đổi sang WebP / AVIF. */
const OPTIMIZABLE = /^https:\/\/res\.cloudinary\.com\//;

/**
 * Ảnh dùng chung của website (thay cho <img>):
 * - Ảnh Cloudinary → next/image: tải đúng cỡ khung hiển thị theo `sizes` (điện thoại nhận ảnh nhỏ), định dạng nhẹ,
 *   tự lazy-load. `fill` = ảnh phủ kín khung cha (khung cha cần position relative / absolute).
 * - Ảnh nguồn khác (link ngoài admin dán vào…) → <img> thường, để không lỗi khi tên miền chưa được khai báo.
 * `preload` = ảnh quan trọng ở đầu trang (ảnh lớn nhất màn hình đầu — LCP): tải NGAY + ưu tiên cao
 *   (loading="eager", fetchPriority="high" — cách Next 16 khuyên dùng; thuộc tính `preload` của next/image chỉ chèn
 *   <link> vào <head>, không có tác dụng với trang tải dữ liệu ở trình duyệt và ảnh vẫn bị lazy).
 * `quality` ≥ 90 → ảnh nét nhất (dùng cho ảnh phóng to); mặc định cân bằng nét / nhẹ. Xem lib/cloudinaryLoader.js.
 */
export default function SiteImage({ src, alt = '', fill = false, width, height, sizes, preload = false, quality, className = '', style, ...rest }) {
  if (!src) return null;
  if (!OPTIMIZABLE.test(src)) {
    const fillCls = fill ? 'absolute inset-0 h-full w-full ' : '';
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} width={width} height={height} loading={preload ? 'eager' : 'lazy'} fetchPriority={preload ? 'high' : undefined} decoding="async"
        className={`${fillCls}${className}`} style={style} {...rest} />
    );
  }
  return (
    <Image src={src} alt={alt} fill={fill} width={fill ? undefined : width} height={fill ? undefined : height}
      sizes={sizes || (fill ? '100vw' : undefined)} quality={quality}
      loading={preload ? 'eager' : 'lazy'} fetchPriority={preload ? 'high' : undefined}
      className={className} style={style} {...rest} />
  );
}
