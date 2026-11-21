/**
 * SĂN BUG frontend: mỗi test mô tả HÀNH VI ĐÚNG. Test ĐỎ = bug đã xác nhận.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

// ------------------------------------------------------------------ vnAddress
describe('danh sách tỉnh/phường', () => {
  it('F04 tải lỗi 1 lần (mạng chập chờn) thì lần sau tải lại được', async () => {
    const data = { provinces: [{ c: '79', n: 'TP Hồ Chí Minh', w: [] }] };
    globalThis.fetch = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ json: async () => data });
    const { useVnProvinces } = await import('@/lib/vnAddress');
    const first = renderHook(() => useVnProvinces());
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    first.unmount();
    const second = renderHook(() => useVnProvinces());
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    expect(globalThis.fetch, 'lỗi lần đầu bị cache vĩnh viễn → không gọi lại').toHaveBeenCalledTimes(2);
    expect(second.result.current.length).toBe(1);
  });
});

// ------------------------------------------------------------------ giỏ hàng + mã giảm giá
describe('giỏ hàng', () => {
  it('F05 đổi số lượng sau khi áp mã % → tổng tiền tính lại theo giỏ mới', async () => {
    const { default: useCartStore } = await import('@/store/useCartStore');
    const s = useCartStore.getState();
    s.addItem({ product: 'p1', size: 'M', price: 100000, qty: 5 }); // 500k
    s.applyCoupon({ code: 'GIAM20', discountType: 'percent', discountValue: 20 }, 100000); // 20% = 100k
    useCartStore.getState().updateQty('p1', 'M', undefined, 1); // còn 100k → 20% = 20k
    expect(useCartStore.getState().totalPrice()).toBe(80000);
  });

  it('F06 addToCart bị từ chối vì hết hàng thì trả về false (để không mở "đã thêm vào giỏ"/chuyển checkout)', async () => {
    vi.doMock('@/i18n/LanguageProvider', () => ({ useT: () => ({ t: (k) => k }) }));
    vi.doMock('@/lib/tracking/tracker', () => ({ track: () => {} }));
    const { default: useCart } = await import('@/hooks/useCart');
    const { result } = renderHook(() => useCart());
    let ret;
    act(() => { ret = result.current.addToCart({ product: 'p1', size: 'M', price: 1, qty: 1, stock: 0 }); });
    expect(ret).toBe(false);
  });

  it('F07 sản phẩm không có thông tin tồn kho không được thêm vô hạn', async () => {
    vi.doMock('@/i18n/LanguageProvider', () => ({ useT: () => ({ t: (k) => k }) }));
    vi.doMock('@/lib/tracking/tracker', () => ({ track: () => {} }));
    const { default: useCart } = await import('@/hooks/useCart');
    const { default: useCartStore } = await import('@/store/useCartStore');
    const { result } = renderHook(() => useCart());
    act(() => { result.current.addToCart({ product: 'p2', size: 'M', price: 1, qty: 500 }, { showToast: false }); });
    expect(useCartStore.getState().items[0]?.qty ?? 0).toBeLessThanOrEqual(99);
  });
});

// ------------------------------------------------------------------ phiên đăng nhập
describe('phiên đăng nhập', () => {
  const mockAuthApi = (overrides) => vi.doMock('@/api/authApi', () => ({
    loginAPI: vi.fn(), registerAPI: vi.fn(), googleLoginAPI: vi.fn(), updateMeAPI: vi.fn(), toggleWishlistAPI: vi.fn(),
    getMeAPI: vi.fn(),
    ...overrides,
  }));

  it('F08 hồ sơ tải về SAU khi đã đăng xuất không được "hồi sinh" người dùng cũ (máy dùng chung)', async () => {
    let resolveMe;
    mockAuthApi({ getMeAPI: vi.fn(() => new Promise((r) => { resolveMe = r; })) });
    const { default: useAuthStore } = await import('@/store/useAuthStore');
    useAuthStore.setState({ token: 't', user: { _id: 'u1', name: 'A' } });
    const pending = useAuthStore.getState().loadProfile();
    useAuthStore.getState().logout();
    resolveMe({ data: { user: { _id: 'u1', name: 'A', phone: '0912', addresses: [{ street: 'Nhà A' }] } } });
    await pending;
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('F09 fetchMe lỗi mạng/500 không được đăng xuất người dùng (chỉ 401 mới đăng xuất)', async () => {
    mockAuthApi({ getMeAPI: vi.fn(() => Promise.reject({ response: { status: 500 } })) });
    const { default: useAuthStore } = await import('@/store/useAuthStore');
    useAuthStore.setState({ token: 't', user: { _id: 'u1' } });
    await useAuthStore.getState().fetchMe();
    expect(useAuthStore.getState().token).toBe('t');
  });

  it('F10 token hết hạn (401) → store trong bộ nhớ cũng xóa phiên, không chỉ localStorage', async () => {
    const { default: axiosClient } = await import('@/api/axiosClient');
    const { default: useAuthStore } = await import('@/store/useAuthStore');
    useAuthStore.setState({ token: 'expired', user: { _id: 'u1' } });
    window.history.pushState({}, '', '/checkout');
    await axiosClient.get('/orders/my', {
      adapter: () => Promise.reject(Object.assign(new Error('401'), { response: { status: 401 }, config: { url: '/orders/my' } })),
    }).catch(() => {});
    expect(useAuthStore.getState().token).toBeNull();
  });

  it('F11 401 ở trang công khai (/checkout) KHÔNG đẩy khách sang /auth (kiểm chứng bản sửa)', async () => {
    const { default: axiosClient } = await import('@/api/axiosClient');
    window.history.pushState({}, '', '/checkout');
    const before = window.location.href;
    await axiosClient.post('/orders', {}, {
      adapter: () => Promise.reject(Object.assign(new Error('401'), { response: { status: 401 }, config: { url: '/orders' } })),
    }).catch(() => {});
    expect(window.location.href).toBe(before);
  });

  it('F12 đăng xuất ở tab khác → tab này cũng đăng xuất (đồng bộ qua storage event)', async () => {
    const { default: useAuthStore } = await import('@/store/useAuthStore');
    useAuthStore.setState({ token: 't', user: { _id: 'u1' } });
    localStorage.setItem('auth-store', JSON.stringify({ state: { user: null, token: null }, version: 0 }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'auth-store' }));
    expect(useAuthStore.getState().token).toBeNull();
  });
});
