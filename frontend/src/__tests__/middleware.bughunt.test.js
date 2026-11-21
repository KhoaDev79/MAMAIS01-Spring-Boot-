/**
 * @vitest-environment node
 * SĂN BUG middleware khách vãng lai. Test ĐỎ = bug đã xác nhận.
 */
import { describe, it, expect } from 'vitest';

// ------------------------------------------------------------------ middleware (guest mode)
describe('middleware (khách vãng lai)', () => {
  const run = async (path, cookie) => {
    const { NextRequest } = await import('next/server');
    const { middleware } = await import('@/middleware');
    const req = new NextRequest(new URL(path, 'http://localhost:3000'), {
      headers: cookie ? { cookie } : {},
    });
    return middleware(req);
  };
  const redirectedTo = (res) => res.headers.get('location');

  it('F01 guest tải được dữ liệu tỉnh/phường /data/vn-units-2025.json (không bị chuyển về /shop)', async () => {
    const res = await run('/data/vn-units-2025.json', 'guestMode=true');
    expect(redirectedTo(res)).toBeNull();
  });

  it('F02 guest vào được trang đăng nhập /auth để đăng nhập/đăng ký', async () => {
    const res = await run('/auth', 'guestMode=true');
    expect(redirectedTo(res)).toBeNull();
  });

  it('F03 guest vào được trang tra cứu đơn /track-order', async () => {
    const res = await run('/track-order', 'guestMode=true');
    expect(redirectedTo(res) || '').not.toContain('/shop');
  });
});

