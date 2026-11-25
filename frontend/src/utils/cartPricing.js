/**
 * Giá giỏ hàng khi có chương trình khuyến mãi — CÙNG quy tắc với server (OrderService / MembershipService), chỉ để khách
 * thấy đúng số tiền trước khi đặt; server luôn tính lại khi đặt hàng.
 *
 * - Hàng khuyến mãi KHÔNG áp mã giảm giá: mã chỉ tính trên tiền hàng giá thường.
 * - Ưu đãi thành viên: món giá thường giảm % như cũ; món khuyến mãi chỉ giảm thêm PHẦN CHÊNH khi giá theo hạng
 *   (giá niêm yết × (1 − %)) thấp hơn giá khuyến mãi → mỗi món chỉ hưởng 1 mức giảm cao nhất, không cộng dồn.
 */

/** Thông tin khuyến mãi gắn vào món khi thêm vào giỏ (từ sản phẩm do API công khai trả về). */
export const cartPromoFields = (product) => (product?.promotion
  ? { promotionId: product.promotion.id, promotionName: product.promotion.name, listPrice: product.originalPrice ?? null }
  : { promotionId: null, promotionName: null, listPrice: null });

export const isSaleItem = (item) => item?.promotionId != null && Number(item.listPrice) > 0;

/** Tiền hàng giá thường (phần duy nhất được áp mã giảm giá). */
export const couponBase = (items) => items.reduce((acc, i) => (isSaleItem(i) ? acc : acc + i.price * i.qty), 0);

export const hasSaleItems = (items) => items.some(isSaleItem);

/** Tiền giảm thành viên với % hạng `percent` (giống MembershipService.memberAmount ở server). */
export const memberAmount = (percent, items) => {
  const regular = couponBase(items);
  const base = Math.min(regular, Math.round((regular * percent) / 100));
  let extra = 0;
  for (const i of items) {
    if (!isSaleItem(i)) continue;
    const gain = i.price - (Number(i.listPrice) * (100 - percent)) / 100;
    if (gain > 0) extra += gain * i.qty;
  }
  return base + Math.round(extra);
};
