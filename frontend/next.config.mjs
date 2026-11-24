import { DEVICE_WIDTHS, SMALL_WIDTHS } from './src/lib/imageWidths.mjs';

/**
 * Header bảo mật cho mọi trang / file (Content-Security-Policy riêng theo từng lần tải trang: src/proxy.js).
 * - nosniff: trình duyệt không đoán sai loại file (chặn file tải lên giả làm script).
 * - Referrer-Policy: web khác chỉ thấy tên miền, không thấy đường dẫn đầy đủ (mã đơn, từ khóa tìm kiếm…).
 * - Permissions-Policy: tắt camera / micro / vị trí / thanh toán của trình duyệt (web không dùng).
 * - X-Frame-Options: không cho web khác nhúng trang (trình duyệt cũ; trình duyệt mới dùng frame-ancestors của CSP).
 * - HSTS (chỉ production): luôn dùng https sau lần truy cập đầu.
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
    : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false, // không lộ "X-Powered-By: Next.js"
  images: {
    // ảnh Cloudinary lấy thẳng từ CDN Cloudinary (thu nhỏ + AVIF/WebP ở đó), không qua server Next: src/lib/cloudinaryLoader.js
    loader: 'custom',
    loaderFile: './src/lib/cloudinaryLoader.js',
    qualities: [75, 90], // 75 = thường (q_auto:good), 90 = nét nhất (q_auto:best, ảnh phóng to)
    // ít cỡ ảnh → khách dùng chung bản đã có sẵn trên CDN (nhanh hơn) — src/lib/imageWidths.mjs
    deviceSizes: DEVICE_WIDTHS,
    imageSizes: SMALL_WIDTHS,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
