// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, renderHook, cleanup } from '@testing-library/react';

// Query hiện tại của trang (đổi theo từng test)
let query = '';
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(query) }));
vi.mock('@/i18n/LanguageProvider', () => ({ useT: () => ({ t: (k) => k }) }));
vi.mock('@/components/order/CarrierTracking', () => ({ default: () => null }));

const trackOrderAPI = vi.fn();
vi.mock('@/api/orderApi', () => ({ trackOrderAPI: (...a) => trackOrderAPI(...a) }));

const ORDER = {
  code: 'DH2612020001', orderStatus: 'shipping', paymentMethod: 'cod', paymentStatus: 'pending',
  items: [{ name: 'Áo thun', size: 'M', qty: 1, price: 200000 }], totalPrice: 200000,
};

afterEach(cleanup);

beforeEach(() => {
  query = '';
  sessionStorage.clear();
  window.history.replaceState(null, '', '/track-order');
  trackOrderAPI.mockReset();
});

describe('Tra cứu đơn: tải lại trang (F5) không mất kết quả', () => {
  it('tra xong → lưu mã lên URL (không có SĐT); mở lại trang tự tra lại và hiện đơn', async () => {
    const { default: TrackOrderPage } = await import('@/components/pages/TrackOrderPage');
    trackOrderAPI.mockResolvedValue({ data: { order: ORDER } });

    const first = render(<TrackOrderPage />);
    fireEvent.change(screen.getByLabelText('track.code'), { target: { value: 'DH2612020001' } });
    fireEvent.change(screen.getByLabelText('track.phone'), { target: { value: '0912345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'track.submit' }));
    await screen.findByText('DH2612020001');
    expect(window.location.search).toBe('?code=DH2612020001');
    expect(window.location.search).not.toContain('0912345678');
    first.unmount();

    // "F5": trang mới, cùng URL, cùng tab (sessionStorage còn)
    query = 'code=DH2612020001';
    trackOrderAPI.mockClear();
    render(<TrackOrderPage />);
    await screen.findByText('DH2612020001');
    expect(trackOrderAPI).toHaveBeenCalledWith('DH2612020001', '0912345678');
    expect(screen.getByLabelText('track.phone').value).toBe('0912345678');
  });

  it('link mở mã đơn KHÁC lần tra trước → không tự điền / tự tra', async () => {
    const { default: TrackOrderPage } = await import('@/components/pages/TrackOrderPage');
    sessionStorage.setItem('mamais01-track-order', JSON.stringify({ code: 'DH1', phone: '0912345678' }));
    query = 'code=DH2';
    render(<TrackOrderPage />);
    await act(async () => {});
    expect(trackOrderAPI).not.toHaveBeenCalled();
    expect(screen.getByLabelText('track.code').value).toBe('DH2');
    expect(screen.getByLabelText('track.phone').value).toBe('');
  });

  it('tra không thấy → xóa lần tra đã lưu (F5 không tự tra lại)', async () => {
    const { default: TrackOrderPage } = await import('@/components/pages/TrackOrderPage');
    trackOrderAPI.mockRejectedValue({ response: { status: 404 } });
    render(<TrackOrderPage />);
    fireEvent.change(screen.getByLabelText('track.code'), { target: { value: 'DH9' } });
    fireEvent.change(screen.getByLabelText('track.phone'), { target: { value: '0912345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'track.submit' }));
    await screen.findByText('track.notFound');
    expect(sessionStorage.getItem('mamais01-track-order')).toBeNull();
  });
});

describe('useUrlState: trang / bộ lọc admin giữ trên URL', () => {
  it('đọc giá trị ban đầu từ URL, ghi thay đổi lên URL, giá trị mặc định thì bỏ khỏi URL', async () => {
    const { useUrlState } = await import('@/hooks/useUrlState');
    query = 'page=3&status=pending';
    window.history.replaceState(null, '', '/admin/orders?page=3&status=pending');

    const { result } = renderHook(() => ({ page: useUrlState('page', 1), status: useUrlState('status', '') }));
    expect(result.current.page[0]).toBe(3);
    expect(result.current.status[0]).toBe('pending');

    act(() => result.current.page[1]((p) => p + 1));
    await waitFor(() => expect(window.location.search).toBe('?page=4&status=pending'));

    act(() => { result.current.status[1](''); result.current.page[1](1); });
    await waitFor(() => expect(window.location.search).toBe(''));
  });

  it('URL sai (page=abc, page=-2) → dùng mặc định; mảng đọc từ chuỗi phân tách dấu phẩy', async () => {
    const { useUrlState } = await import('@/hooks/useUrlState');
    query = 'page=abc&sizes=S,M';
    const { result } = renderHook(() => ({ page: useUrlState('page', 1), sizes: useUrlState('sizes', []) }));
    expect(result.current.page[0]).toBe(1);
    expect(result.current.sizes[0]).toEqual(['S', 'M']);
    query = 'page=-2';
    const again = renderHook(() => useUrlState('page', 1));
    expect(again.result.current[0]).toBe(1);
  });
});
