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

/** Che giữa SĐT in trên tem dán ngoài hộp (như tem SPX / Shopee): 0344117735 → 0344****35. */
export const maskPhone = (phone) => {
  const d = String(phone || '').replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0');
  if (d.length < 7) return d;
  return `${d.slice(0, 4)}${'*'.repeat(d.length - 6)}${d.slice(-2)}`;
};

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const initials = (words, max) => (words.length === 1 && !/^\d+$/.test(words[0])
  ? words[0].slice(0, max) : words.map((w) => (/^\d+$/.test(w) ? w : w[0])).join('').slice(0, max));

/**
 * Mã phân loại tuyến (mô phỏng): kho chia hàng theo khu vực người nhận — TỈNH-PHƯỜNG-SỐ, vd "HCM-HT-07".
 * Tính cố định từ địa chỉ (cùng phường → cùng mã).
 */
export const sortCode = (info = {}) => {
  const province = fold(info.province).replace(/^(THANH PHO|TINH|TP)\s+/, '').split(' ').filter(Boolean);
  const wardText = fold(info.ward).replace(/^(PHUONG|XA|DAC KHU|THI TRAN|P)\s+/, '');
  const ward = wardText.split(' ').filter(Boolean);
  const p = province.length ? initials(province, 3) : 'VN';
  const w = ward.length ? initials(ward, 3) : '00';
  const bucket = [...wardText].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 30 + 1;
  return `${p}-${w}-${String(bucket).padStart(2, '0')}`;
};
