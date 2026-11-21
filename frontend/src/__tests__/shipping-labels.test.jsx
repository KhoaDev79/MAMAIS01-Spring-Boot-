import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

afterEach(cleanup);

const ID_OK = 'aaaaaaaaaaaaaaaaaaaaaaa1';
const ID_NO_CODE = 'aaaaaaaaaaaaaaaaaaaaaaa2';
const ID_CANCELLED = 'aaaaaaaaaaaaaaaaaaaaaaa3';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(`ids=${ID_OK},${ID_NO_CODE},${ID_CANCELLED},${ID_OK},khong-hop-le`),
}));
vi.mock('qrcode', () => ({ default: { toCanvas: vi.fn(() => Promise.resolve()) } }));

const base = {
  paymentMethod: 'cod', paymentStatus: 'pending', totalPrice: 656000, createdAt: '2026-11-21T07:00:00Z',
  shippingInfo: { fullName: 'Đăng Khoa', phone: '0344117735', street: '1 Lê Lợi', ward: 'Phường An Nhơn', province: 'TP.HCM', note: 'Gọi trước' },
  items: [{ product: 'p1', name: 'HÔTEL MAMA LONGSLEEVE', size: 'M', qty: 2 }],
};
const orders = {
  [ID_OK]: { ...base, _id: ID_OK, orderNumber: 'DH2611210109', orderStatus: 'shipping', carrier: 'spx', trackingNumber: 'SPXVN012345678901' },
  [ID_NO_CODE]: { ...base, _id: ID_NO_CODE, orderNumber: 'DH2611210110', orderStatus: 'confirmed' },
  [ID_CANCELLED]: { ...base, _id: ID_CANCELLED, orderNumber: 'DH2611210111', orderStatus: 'cancelled', trackingNumber: 'SPXVN099999999999' },
};
const getOrderByIdAPI = vi.fn((id) => Promise.resolve({ data: { order: orders[id] } }));
vi.mock('@/api/orderApi', () => ({ getOrderByIdAPI: (id) => getOrderByIdAPI(id) }));

import ShippingLabelsPage from '@/components/admin/pages/ShippingLabelsPage';

describe('Trang in tem giao hàng', () => {
  it('in tem đơn có mã vận đơn, bỏ qua đơn chưa có mã / đã hủy, bỏ trùng và id sai', async () => {
    const { container } = render(<ShippingLabelsPage />);
    expect(await screen.findByText('SPXVN012345678901')).toBeTruthy();

    expect(getOrderByIdAPI).toHaveBeenCalledTimes(3); // trùng + id sai không gọi API
    expect(container.querySelectorAll('section.lbl')).toHaveLength(1);
    expect(screen.getByText('In tem giao hàng (1 tem)')).toBeTruthy();
    expect(screen.getByText('DH2611210110 — chưa có mã vận đơn')).toBeTruthy();
    expect(screen.getByText('DH2611210111 — đơn đã hủy')).toBeTruthy();

    const label = container.querySelector('section.lbl');
    expect(label.textContent).toContain('SPX Express');
    expect(label.textContent).toContain('Đăng Khoa 0344****35');   // SĐT che giữa
    expect(label.textContent).not.toContain('0344117735');
    expect(label.textContent).toContain('1 Lê Lợi, Phường An Nhơn, TP.HCM');
    expect(label.textContent).toContain('656.000');            // COD chưa thu
    expect(label.textContent).toContain('2× HÔTEL MAMA LONGSLEEVE (M)');
    expect(label.textContent).toContain('HCM-AN-');               // mã phân loại tuyến
    expect(label.textContent).toContain('Cho xem hàng, không cho thử');
    expect(label.textContent).toContain('Chữ ký người nhận');
    expect(label.querySelectorAll('svg.lbl-barcode-sm rect').length).toBeGreaterThan(10); // mã vạch mã đơn shop
    expect(label.textContent).toContain('Gọi trước');
    // Mã vạch đã được vẽ vào SVG
    expect(label.querySelectorAll('svg.lbl-barcode rect').length).toBeGreaterThan(10);
  });
});
