import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

// Các route cần bảo vệ
const protectedRoutes = ['/api/auth/me', '/api/auth/change-password', '/api/orders', '/api/auth/wishlist'];
const adminRoutes = ['/api/auth/users', '/api/admin']; // Ví dụ các route admin

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  // Kiểm tra xem route hiện tại có nằm trong danh sách cần bảo vệ không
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
      // Xác thực JWT bằng jose (vì jsonwebtoken không chạy được trên Edge Runtime)
      const secret = new TextEncoder().encode(process.env.JWT_SECRET);
      const { payload } = await jwtVerify(token, secret);

      // Thêm userId vào header để các Route Handlers phía sau có thể dùng
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set('x-user-id', payload.id);

      // Nếu là admin route, ta không thể check role trực tiếp từ token nếu token không chứa role.
      // Giải pháp: Có thể fetch user DB ở Route Handler hoặc đảm bảo JWT payload có chứa role.
      // Ở file generateToken.js cũ, payload chỉ có { id }. 
      // Do đó check admin thực sự sẽ phải làm ở Route Handler, middleware chỉ đảm bảo đã login.

      return NextResponse.next({
        request: {
          headers: requestHeaders,
        },
      });
    } catch (error) {
      return NextResponse.json({ message: 'Not authorized, token failed' }, { status: 401 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/:path*'],
};
