import { NextResponse } from 'next/server';

/**
 * Proxy (Next 16 — trước đây là middleware): chế độ khách vãng lai + Content Security Policy (CSP).
 *
 * CSP: mỗi lần tải trang tạo 1 `nonce` ngẫu nhiên; chỉ script có đúng nonce (script của Next.js) và script do chúng nạp
 * ('strict-dynamic', vd nút đăng nhập Google) mới chạy → mã độc chèn vào trang (XSS) không chạy được, không lấy được
 * phiên đăng nhập. Next tự gắn nonce vào script của nó khi thấy header CSP trong request (trang render động).
 */
const isDev = process.env.NODE_ENV === 'development';

/** Gốc (origin) của backend API để trình duyệt được phép gọi; '/api' tương đối → cùng gốc ('self'). */
function apiOrigin() {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL || '').origin;
  } catch {
    return '';
  }
}

function contentSecurityPolicy(nonce) {
  const google = 'https://accounts.google.com';
  const turnstile = 'https://challenges.cloudflare.com'; // Cloudflare Turnstile (xác minh người thật): script + khung widget
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${google} ${turnstile}${isDev ? " 'unsafe-eval'" : ''}`,
    // thuộc tính style="" (bố cục, hiệu ứng) cần 'unsafe-inline'; style không chạy được mã nên rủi ro thấp
    `style-src 'self' 'unsafe-inline' ${google}`,
    // ảnh: Cloudinary, ảnh mặc định ở web ngoài, mã QR chuyển khoản…
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' ${apiOrigin()} ${google}${isDev ? ' ws: http://localhost:*' : ''}`.replace(/\s+/g, ' '),
    // popup / khung đăng nhập Google, bản đồ cửa hàng
    `frame-src ${google} ${turnstile} https://maps.google.com https://www.google.com`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'", // không cho web khác nhúng trang (chống clickjacking)
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

/**
 * Trả về trang kèm CSP (header cho trình duyệt + header request để Next gắn nonce vào script).
 * `rewriteTo`: vẽ trang ở đường dẫn khác (URL trên trình duyệt giữ nguyên) — dùng cho trang 404.
 */
function withCsp(request, rewriteTo) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = contentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = rewriteTo
    ? NextResponse.rewrite(rewriteTo, { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

/**
 * Trang sản phẩm có loading.js → Next stream trang ngay với mã 200, notFound() trong trang không đổi được thành 404
 * (xem docs: streaming → "The HTTP contract"). Nên với lượt TẢI TRANG TRỰC TIẾP (gõ link, Google, link chia sẻ) kiểm tra
 * trước ở đây: backend báo 404 → vẽ trang 404 với mã 404 thật. Chuyển trang trong web (yêu cầu RSC / prefetch) không
 * kiểm tra → không chậm thêm. Backend lỗi / chậm quá 1,5 giây → bỏ qua, trang tự xử lý như cũ.
 */
const PRODUCT_PATH = /^\/products\/([^/]+)\/?$/;

function productApiBase() {
  const base = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api';
  return /^https?:\/\//.test(base) ? base.replace(/\/$/, '') : null; // '/api' tương đối: proxy không gọi được → bỏ qua
}

async function isMissingProduct(request, pathname) {
  const m = PRODUCT_PATH.exec(pathname);
  if (!m || request.method !== 'GET') return false;
  const h = request.headers;
  if (h.get('rsc') || h.get('next-router-prefetch') || h.get('next-router-state-tree')) return false; // chuyển trang trong web
  const base = productApiBase();
  if (!base) return false;
  try {
    const res = await fetch(`${base}/products/slug/${m[1]}`, { cache: 'no-store', signal: AbortSignal.timeout(1500) });
    return res.status === 404;
  } catch {
    return false;
  }
}


// Các route cần bảo vệ
const protectedRoutes = ['/api/auth/me', '/api/auth/change-password', '/api/orders', '/api/auth/wishlist'];
const adminRoutes = ['/api/auth/users', '/api/admin']; // Ví dụ các route admin

export async function proxy(request) {
  const { pathname, searchParams } = request.nextUrl;
  
  // 1. Logic Guest Mode
  if (searchParams.get('guest') === '1') {
    const response = NextResponse.redirect(new URL('/shop', request.url));
    response.cookies.set('guestMode', 'true', { path: '/', maxAge: 2592000 });
    return response;
  }
  
  if (searchParams.get('admin') === '1') {
    const response = NextResponse.redirect(new URL('/', request.url));
    response.cookies.delete('guestMode');
    return response;
  }

  const isGuest = request.cookies.get('guestMode')?.value === 'true';

  // Nếu là Guest, giới hạn quyền truy cập các trang
  // Không áp dụng luật chặn này cho các tài nguyên tĩnh, _next, và API
  // File tĩnh trong public/ (vd. /data/vn-units-2025.json — danh sách tỉnh/phường ở trang thanh toán) không bao giờ bị chặn:
  // trước đây bị chuyển về /shop → trang thanh toán không có tỉnh/phường, khách vãng lai không đặt được hàng
  const isStaticFile = /\.[a-z0-9]+$/i.test(pathname);
  if (isGuest && !isStaticFile && !pathname.startsWith('/api') && !pathname.startsWith('/_next') && !pathname.startsWith('/images') && !pathname.startsWith('/data')) {
    // Các trang Guest được phép vào
    // /auth: khách vãng lai muốn đăng nhập / đăng ký (đăng nhập xong cookie guestMode được xóa ở useAuthStore)
    const allowedGuestPaths = ['/shop', '/product', '/cart', '/checkout', '/collections', '/privacy', '/the-new', '/help', '/auth', '/track-order'];
    
    // Nếu pathname === '/' thì isAllowed sẽ false vì nó không startsWith bất kỳ cái nào ngoại trừ '/' 
    // Wait, startsWith('/shop') sẽ khớp '/shop/abc'. pathname === '/' không startsWith('/shop')
    let isAllowed = false;
    for (const p of allowedGuestPaths) {
      if (pathname.startsWith(p)) {
        isAllowed = true;
        break;
      }
    }
    
    if (!isAllowed) {
      return NextResponse.redirect(new URL('/shop', request.url));
    }
  }

  // 2. Logic API Auth (Migrated to Spring Boot)
  // Backend now runs on port 8080 and handles its own JWT validation via Spring Security.
  if (pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  if (await isMissingProduct(request, pathname)) {
    // đường dẫn không có route nào → Next vẽ app/not-found.js với mã 404 (URL trên trình duyệt giữ nguyên)
    return withCsp(request, new URL('/_missing-product', request.url));
  }

  return withCsp(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
