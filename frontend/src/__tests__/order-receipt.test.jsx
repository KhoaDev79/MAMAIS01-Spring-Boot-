import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

afterEach(cleanup);

const ID_OK = 'aaaaaaaaaaaaaaaaaaaaaaa1';
const ID_CANCELLED = 'aaaaaaaaaaaaaaaaaaaaaaa2';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(`ids=${ID_OK},${ID_CANCELLED},${ID_OK},sai-id`),
}));

const orders = {
  [ID_OK]: {
    _id: ID_OK, orderNumber: 'DH2611220150', orderStatus: 'confirmed', createdAt: '2026-11-22T07:30:00Z',
    paymentMethod: 'cod', paymentStatus: 'pending', couponCode: 'SALE10',
    items: [{ name: 'HÔTEL MAMA LONGSLEEVE - BABY', size: 'M', qty: 2, price: 722500 }, { name: 'SSMA LEATHER BELT', size: 'ONE SIZE', qty: 1, price: 1050000 }],
    itemsPrice: 2495000, discountAmount: 374250, memberDiscount: 124750, memberTier: 'GOLD', shippingPrice: 0, totalPrice: 2120750,
    shippingInfo: { fullName: 'Đăng Khoa', phone: '0344117735', street: '1 Lê Lợi', ward: 'Phường Bến Nghé', province: 'TP.HCM', note: 'Gọi trước' },
  },
  [ID_CANCELLED]: { _id: ID_CANCELLED, orderNumber: 'DH2611220151', orderStatus: 'cancelled', items: [] },
};
const getOrderByIdAPI = vi.fn((id) => Promise.resolve({ data: { order: orders[id] } }));
vi.mock('@/api/orderApi', () => ({ getOrderByIdAPI: (id) => getOrderByIdAPI(id) }));

import { RECEIPT_POLICY } from '@/content/helpContent';
import OrderReceiptPage from '@/components/admin/pages/OrderReceiptPage';

describe('Trang in hóa đơn bán hàng', () => {
  it('in hóa đơn đơn chưa hủy với đủ thông tin; bỏ đơn đã hủy, bỏ trùng và id sai', async () => {
    const { container } = render(<OrderReceiptPage />);
    expect(await screen.findByText('HÓA ĐƠN BÁN HÀNG', {}, { timeout: 5000 })).toBeTruthy();
    expect(getOrderByIdAPI).toHaveBeenCalledTimes(2);
    expect(container.querySelectorAll('section.rc')).toHaveLength(1);
    expect(screen.getByText('DH2611220151 — đơn đã hủy')).toBeTruthy();

    const t = container.querySelector('section.rc').textContent;
    expect(t).toContain('DH2611220150');
    expect(t).toContain('Đăng Khoa');
    expect(t).toContain('0344117735');
    expect(t).not.toContain('Giao đến');                // hóa đơn không in địa chỉ giao
    expect(t).toContain('HÔTEL MAMA LONGSLEEVE - BABY');
    expect(t).toContain('Size M2722.500đ1.445.000đ');   // Size | SL | Đơn giá | T.Tiền
    expect(t).toContain('1.445.000đ');                  // 2 × 722.500
    expect(t).toContain('Tổng tiền hàng (3 SP)2.495.000đ');
    expect(t).toContain('Giảm giá (mã SALE10)-249.500đ'); // 374.250 − 124.750
    expect(t).toContain('Ưu đãi thành viên (Vàng)-124.750đ');
    expect(t).not.toContain('Phí vận chuyển');           // mua tại cửa hàng, phí 0 → không in
    expect(t).not.toContain('Kênh bán');
    expect(t).not.toContain('Website');
    expect(t).toContain('TỔNG CỘNG2.120.750đ');
    expect(t).toContain('Bằng chữ: Hai triệu một trăm hai mươi nghìn bảy trăm năm mươi đồng');
    expect(t).toContain('Tiền mặt khi nhận hàng (COD)');
    expect(t).toContain('Đã thanh toán0đ');
    expect(t).toContain('Còn phải thu2.120.750đ');
    for (const line of RECEIPT_POLICY) expect(t).toContain(line);       // ý chính chính sách đổi trả
    expect(t).toContain('Gọi trước');
    expect(t).toContain('Cảm ơn quý khách!');
    expect(container.querySelector('section.rc svg[aria-label="MAMAÉ Atelier"]')).toBeTruthy();   // logo
    expect(container.querySelector('svg.rc-barcode, canvas')).toBeNull();                       // không mã vạch / QR
  });
});
