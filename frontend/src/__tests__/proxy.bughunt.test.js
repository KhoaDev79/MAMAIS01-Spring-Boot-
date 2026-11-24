/**
 * @vitest-environment node
 * SĂN BUG middleware khách vãng lai. Test ĐỎ = bug đã xác nhận.
 */
import { describe, it, expect } from 'vitest';

// ------------------------------------------------------------------ middleware (guest mode)
describe('middleware (khách vãng lai)', () => {
  const run = async (path, cookie) => {
    const { NextRequest } = await import('next/server');
    const { proxy } = await import('@/proxy'); // Next 16: middleware → proxy
    const req = new NextRequest(new URL(path, 'http://localhost:3000'), {
      headers: cookie ? { cookie } : {},
    });
    return proxy(req);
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

// ------------------------------------------------------------------ Content Security Policy
describe('proxy: Content Security Policy', () => {
  const csp = async (path) => {
    const { NextRequest } = await import('next/server');
    const { proxy } = await import('@/proxy');
    const res = await proxy(new NextRequest(new URL(path, 'http://localhost:3000')));
    return res.headers.get('content-security-policy') || '';
  };

  it('mỗi lần tải trang có nonce mới; chặn nhúng trang, plugin, script lạ', async () => {
    const a = await csp('/shop');
    const b = await csp('/shop');
    const nonce = (h) => h.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce(a)).toBeTruthy();
    expect(nonce(a)).not.toBe(nonce(b));
    expect(a).toContain("'strict-dynamic'");
    expect(a).toContain("frame-ancestors 'none'");
    expect(a).toContain("object-src 'none'");
    expect(a).not.toMatch(/script-src[^;]*'unsafe-inline'/);
  });

  it('API không gắn CSP (không phải trang HTML)', async () => {
    expect(await csp('/api/chat')).toBe('');
  });
});
