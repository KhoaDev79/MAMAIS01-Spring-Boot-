/** Vận đơn: tên hãng, đơn nào tạo được vận đơn / in được tem, tiền thu hộ. Dùng chung cho admin, tem in, trang khách. */

const CARRIER_NAMES = { spx: 'SPX Express' };

/** Tên hãng vận chuyển hiển thị ("spx" → "SPX Express"). */
export const carrierName = (carrier) => (carrier ? CARRIER_NAMES[carrier] || String(carrier).toUpperCase() : '');

/** Tạo được vận đơn: đơn đã xác nhận, hoặc đơn đang giao từ trước nhưng chưa có mã (đơn cũ). */
export const canCreateShipment = (order) =>
  !order?.trackingNumber && (order?.orderStatus === 'confirmed' || order?.orderStatus === 'shipping');

/** In được tem: đã có mã vận đơn và đơn chưa bị hủy. */
export const canPrintLabel = (order) => Boolean(order?.trackingNumber) && order?.orderStatus !== 'cancelled';

/** Tiền shipper thu hộ (COD chưa thu); đã thanh toán / chuyển khoản → 0. */
export const codAmount = (order) =>
  order?.paymentMethod === 'cod' && order?.paymentStatus !== 'paid' ? Number(order?.totalPrice) || 0 : 0;

/** Địa chỉ giao đầy đủ 1 dòng. */
export const fullAddress = (info = {}) =>
  [info.street, info.ward, info.district, info.province].filter(Boolean).join(', ');
