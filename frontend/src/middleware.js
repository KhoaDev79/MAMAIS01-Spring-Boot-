import { NextResponse } from 'next/server';


// Các route cần bảo vệ
const protectedRoutes = ['/api/auth/me', '/api/auth/change-password', '/api/orders', '/api/auth/wishlist'];
const adminRoutes = ['/api/auth/users', '/api/admin']; // Ví dụ các route admin

export async function middleware(request) {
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

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
