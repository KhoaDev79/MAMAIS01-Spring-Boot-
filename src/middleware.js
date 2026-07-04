import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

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
  if (isGuest && !pathname.startsWith('/api') && !pathname.startsWith('/_next') && !pathname.startsWith('/images') && !pathname.endsWith('.jpg') && !pathname.endsWith('.png')) {
    // Các trang Guest được phép vào
    const allowedGuestPaths = ['/shop', '/product', '/cart', '/checkout'];
    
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

  // 2. Logic API Auth
  if (pathname.startsWith('/api/')) {
    // Khách hàng có thể tạo đơn hàng (POST /api/orders) mà không cần đăng nhập
    if (pathname === '/api/orders' && request.method === 'POST') {
      // Do nothing, let it pass to NextResponse.next() at the end
    } else {
      const isProtected = protectedRoutes.some(route => pathname.startsWith(route));
      const isAdmin = adminRoutes.some(route => pathname.startsWith(route));

      if (isProtected || isAdmin) {
        const authHeader = request.headers.get('authorization');
        let token = null;

        if (authHeader && authHeader.startsWith('Bearer ')) {
          token = authHeader.substring(7);
        }

        if (!token) {
          return NextResponse.json({ message: 'Not authorized, no token' }, { status: 401 });
        }

        try {
          const secret = new TextEncoder().encode(process.env.JWT_SECRET);
          const { payload } = await jwtVerify(token, secret);

          const requestHeaders = new Headers(request.headers);
          requestHeaders.set('x-user-id', payload.id);

          return NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          });
        } catch (error) {
          return NextResponse.json({ message: 'Not authorized, token failed' }, { status: 401 });
        }
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
