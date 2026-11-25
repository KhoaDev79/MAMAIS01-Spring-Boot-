import { describe, it, expect } from 'vitest';
import { cartPromoFields, couponBase, memberAmount, hasSaleItems } from '@/utils/cartPricing';
import { expectedPrice, isoToVnInput, vnInputToIso, listPriceOf, ITEM_PERCENTS, priceForPercent, percentOfCustom } from '@/components/admin/promotions/promotionUtils';

const sale = { product: 'a', price: 700000, qty: 1, promotionId: 1, listPrice: 1000000 };
const regular = { product: 'b', price: 500000, qty: 1, promotionId: null, listPrice: null };

describe('utils/cartPricing — không cộng dồn (giống server)', () => {
  it('món thêm vào giỏ mang thông tin chương trình', () => {
    expect(cartPromoFields({ price: 700000, originalPrice: 1000000, promotion: { id: 7, name: 'BF' } }))
      .toEqual({ promotionId: 7, promotionName: 'BF', listPrice: 1000000 });
    expect(cartPromoFields({ price: 500000 })).toEqual({ promotionId: null, promotionName: null, listPrice: null });
  });

  it('mã giảm giá chỉ tính trên hàng giá thường', () => {
    expect(couponBase([sale, regular])).toBe(500000);
    expect(couponBase([sale])).toBe(0);
    expect(hasSaleItems([regular])).toBe(false);
  });

  it('hạng thành viên: chỉ giảm thêm phần chênh khi có lợi hơn giá khuyến mãi', () => {
    expect(memberAmount(10, [regular])).toBe(50000);
    expect(memberAmount(10, [sale])).toBe(0); // sale 30% tốt hơn hạng 10%
    expect(memberAmount(10, [{ ...sale, price: 950000, qty: 2 }])).toBe(100000); // sale 5%: chênh 50.000 × 2
    expect(memberAmount(10, [sale, regular])).toBe(50000);
  });
});

describe('admin promotionUtils', () => {
  it('giờ Việt Nam ↔ ISO UTC', () => {
    expect(vnInputToIso('2026-11-27T00:00')).toBe('2026-11-26T17:00:00.000Z');
    expect(isoToVnInput('2026-11-26T17:00:00.000Z')).toBe('2026-11-27T00:00');
    expect(vnInputToIso('')).toBeNull();
  });

  it('giá dự kiến giống server: % làm tròn 1.000đ, không làm giá tăng', () => {
    expect(expectedPrice({ price: 199000, listPrice: 199000, customPrice: '' }, 'PERCENT', 30)).toMatchObject({ final: 139000, applies: true });
    expect(expectedPrice({ price: 800000, listPrice: 1000000, customPrice: '' }, 'PERCENT', 10)).toMatchObject({ final: 800000, applies: false });
    expect(expectedPrice({ price: 500000, listPrice: 500000, customPrice: '' }, 'FIXED', 120000).final).toBe(380000);
    expect(expectedPrice({ price: 500000, listPrice: 500000, customPrice: '299000' }, 'CUSTOM', 0).final).toBe(299000);
    expect(listPriceOf(800000, 1000000)).toBe(1000000);
  });
});

describe('giảm riêng theo % cho từng sản phẩm', () => {
  it('các mức 5% → 70%', () => {
    expect(ITEM_PERCENTS[0]).toBe(5);
    expect(ITEM_PERCENTS.at(-1)).toBe(70);
    expect(ITEM_PERCENTS).toHaveLength(14);
  });
  it('quy đổi % → giá riêng (làm tròn 1.000đ) và ngược lại', () => {
    expect(priceForPercent(850000, 50)).toBe(425000);
    expect(priceForPercent(199000, 15)).toBe(169000); // 169.150 → 169.000
    expect(percentOfCustom(850000, '425000')).toBe(50);
    expect(percentOfCustom(850000, '400000')).toBeNull(); // giá nhập tay cũ không khớp mức nào
    expect(expectedPrice({ price: 850000, listPrice: 850000, customPrice: String(priceForPercent(850000, 70)) }, 'CUSTOM', 0))
      .toMatchObject({ final: 255000, applies: true });
  });
});
