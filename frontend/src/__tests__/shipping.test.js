import { describe, it, expect } from 'vitest';
import { codAmount, fullAddress } from '@/utils/shipping';

describe('utils/shipping', () => {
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
