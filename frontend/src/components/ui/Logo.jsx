"use client";
import LOGO_PATHS from './logoPaths';

/**
 * Logo "MAMAÉ Atelier" — hình vector dựng sẵn (logoPaths.js, tự sinh từ Bodoni Moda + Pinyon Script đã chuyển thành
 * đường nét, kèm dấu sắc mảnh trên "É" và râu chữ A của "Atelier" vẽ tay). Cùng dữ liệu với bộ file in ấn trong
 * public/brand/ → logo trên web và logo in giống hệt nhau; không phải tải font riêng.
 *
 * - Một màu phẳng theo màu chữ (currentColor): #111 trên nền sáng, trắng trên nền ảnh / nền tối.
 * - Cỡ theo `size` (cỡ chữ CSS): 1em = 200 đơn vị của hình → logo cao bằng đúng tỉ lệ như khi còn dùng chữ.
 * - Mọi cỡ, mọi trang dùng CÙNG 1 bản ("-small": nét thanh vững, rõ trên màn hình) → logo giống hệt nhau ở mọi nơi.
 *   (Bản nét siêu mảnh chỉ dùng cho in cỡ lớn — file trong public/brand/.)
 *
 * layout: 'inline' (mặc định — header, menu) · 'stacked' (Atelier dưới, canh phải — trang đăng nhập, nhãn, ảnh đại diện).
 */
const SIZES = {
  xs: 'text-[10px]',
  sm: 'text-xs',
  md: 'text-xl md:text-2xl',
  lg: 'text-2xl md:text-3xl',
  xl: 'text-3xl lg:text-4xl',
  // Logo cỡ lớn ở trang đăng nhập
  hero: 'text-[44px] sm:text-[64px] lg:text-[clamp(56px,5.6vw,100px)]',
  inherit: '', // theo cỡ chữ của phần tử cha (vd họa tiết thẻ thành viên)
};

const Logo = ({
  variant = 'dark',   // 'dark' | 'light' | 'auto'
  size = 'md',
  layout = 'inline',
  className = '',
  isTransparent = false, // for Header auto variant
}) => {
  const light = variant === 'light' || (isTransparent && variant === 'auto');
  const key = `${layout === 'stacked' ? 'stacked' : 'horizontal'}-small`;
  const { w, h, d } = LOGO_PATHS[key];
  return (
    <span className={`inline-flex leading-none select-none ${light ? 'text-white' : 'text-[#111]'} ${SIZES[size] ?? SIZES.md} ${className}`}>
      <svg role="img" aria-label="MAMAÉ Atelier" viewBox={`0 0 ${w} ${h}`}
        style={{ height: `${h / 200}em`, width: 'auto', display: 'block', overflow: 'visible' }}
        fill="currentColor" xmlns="http://www.w3.org/2000/svg">
        <title>MAMAÉ Atelier</title>
        <path d={d} />
      </svg>
    </span>
  );
};

export default Logo;
