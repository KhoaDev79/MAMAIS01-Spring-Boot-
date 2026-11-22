/** Giao hàng: tiền thu hộ, địa chỉ giao. Dùng chung cho admin, hóa đơn, trang khách. */

/** Tiền shipper thu hộ (COD chưa thu); đã thanh toán / chuyển khoản → 0. */
export const codAmount = (order) =>
  order?.paymentMethod === 'cod' && order?.paymentStatus !== 'paid' ? Number(order?.totalPrice) || 0 : 0;

/** Địa chỉ giao đầy đủ 1 dòng. */
export const fullAddress = (info = {}) =>
  [info.street, info.ward, info.district, info.province].filter(Boolean).join(', ');
