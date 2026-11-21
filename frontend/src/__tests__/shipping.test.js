import { describe, it, expect } from 'vitest';
import { carrierName, canCreateShipment, canPrintLabel, codAmount, fullAddress } from '@/utils/shipping';

describe('utils/shipping', () => {
  it('tên hãng', () => {
    expect(carrierName('spx')).toBe('SPX Express');
    expect(carrierName('ghn')).toBe('GHN');
    expect(carrierName(null)).toBe('');
  });

  it('tạo vận đơn: chỉ đơn đã xác nhận / đang giao chưa có mã', () => {
    expect(canCreateShipment({ orderStatus: 'confirmed' })).toBe(true);
    expect(canCreateShipment({ orderStatus: 'shipping' })).toBe(true);
    expect(canCreateShipment({ orderStatus: 'shipping', trackingNumber: 'SPXVN1' })).toBe(false);
    expect(canCreateShipment({ orderStatus: 'pending' })).toBe(false);
    expect(canCreateShipment({ orderStatus: 'cancelled' })).toBe(false);
  });

  it('in tem: có mã và chưa hủy', () => {
    expect(canPrintLabel({ orderStatus: 'shipping', trackingNumber: 'SPXVN1' })).toBe(true);
    expect(canPrintLabel({ orderStatus: 'completed', trackingNumber: 'SPXVN1' })).toBe(true);
    expect(canPrintLabel({ orderStatus: 'cancelled', trackingNumber: 'SPXVN1' })).toBe(false);
    expect(canPrintLabel({ orderStatus: 'shipping' })).toBe(false);
  });

  it('tiền thu hộ: COD chưa thu mới thu', () => {
    expect(codAmount({ paymentMethod: 'cod', paymentStatus: 'pending', totalPrice: 656000 })).toBe(656000);
    expect(codAmount({ paymentMethod: 'cod', paymentStatus: 'paid', totalPrice: 656000 })).toBe(0);
    expect(codAmount({ paymentMethod: 'bank_transfer', paymentStatus: 'paid', totalPrice: 656000 })).toBe(0);
  });

  it('địa chỉ đầy đủ bỏ phần trống', () => {
    expect(fullAddress({ street: '1 Lê Lợi', ward: 'P. Bến Nghé', district: '', province: 'TP.HCM' }))
      .toBe('1 Lê Lợi, P. Bến Nghé, TP.HCM');
  });
});
