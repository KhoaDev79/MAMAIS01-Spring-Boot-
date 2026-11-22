/**
 * Hóa đơn bán hàng (in khổ giấy nhiệt 80 mm): tính các dòng tiền từ đơn hàng.
 * Đơn lưu sẵn: itemsPrice (tạm tính), discountAmount (TỔNG tiền giảm = giảm theo mã + ưu đãi thành viên), memberDiscount,
 * shippingPrice, totalPrice. Hóa đơn tách riêng giảm theo mã và ưu đãi thành viên cho khách dễ đọc.
 */
const TIER_NAMES = { BRONZE: 'Đồng', SILVER: 'Bạc', GOLD: 'Vàng', MAMAIS01: 'MAMAÉ' };
const PAYMENT_NAMES = { cod: 'Tiền mặt khi nhận hàng (COD)', bank_transfer: 'Chuyển khoản ngân hàng' };

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** In được hóa đơn: mọi đơn trừ đơn đã hủy. */
export const canPrintReceipt = (order) => Boolean(order) && order.orderStatus !== 'cancelled';

/** Tên hình thức thanh toán trên hóa đơn. */
export const paymentName = (method) => PAYMENT_NAMES[method] || String(method || '').toUpperCase();

/**
 * Các dòng tiền của hóa đơn.
 * @returns {{ items: {name,size,qty,price,amount}[], qty, subtotal, couponCode, couponDiscount, memberTier, memberDiscount,
 *            shipping, total, paid, due }}  — paid: đã thanh toán; due: số tiền còn phải thu khi giao (COD chưa thu).
 */
export function receiptLines(order) {
  const items = (order?.items || []).map((it) => {
    const qty = num(it.qty);
    const price = num(it.price);
    return { name: it.name || '', size: it.size && it.size !== 'ONE SIZE' ? it.size : '', qty, price, amount: qty * price };
  });
  const subtotal = num(order?.itemsPrice) || items.reduce((s, it) => s + it.amount, 0);
  const memberDiscount = num(order?.memberDiscount);
  const couponDiscount = Math.max(0, num(order?.discountAmount) - memberDiscount);
  const shipping = num(order?.shippingPrice);
  const total = num(order?.totalPrice);
  const paid = order?.paymentStatus === 'paid' || order?.paymentStatus === 'refunded';
  return {
    items,
    qty: items.reduce((s, it) => s + it.qty, 0),
    subtotal,
    couponCode: couponDiscount > 0 ? (order?.couponCode || '') : '',
    couponDiscount,
    memberTier: memberDiscount > 0 ? (TIER_NAMES[order?.memberTier] || order?.memberTier || '') : '',
    memberDiscount,
    shipping,
    total,
    paid,
    due: paid ? 0 : total,
  };
}

/* ── Số tiền bằng chữ (dòng "Bằng chữ" bắt buộc trên hóa đơn) ── */
const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const SCALES = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];

/** Đọc 1 nhóm 3 chữ số; full = có nhóm lớn hơn đứng trước → đọc đủ "không trăm", "linh". */
function readGroup(n, full) {
  const h = Math.floor(n / 100);
  const t = Math.floor(n / 10) % 10;
  const u = n % 10;
  const out = [];
  if (full || h > 0) out.push(`${DIGITS[h]} trăm`);
  if (t === 0) { if (u > 0 && (full || h > 0)) out.push('linh'); }
  else out.push(t === 1 ? 'mười' : `${DIGITS[t]} mươi`);
  if (u > 0) out.push(u === 1 && t >= 2 ? 'mốt' : u === 5 && t >= 1 ? 'lăm' : DIGITS[u]);
  return out.join(' ');
}

/** 2120750 → "Hai triệu một trăm hai mươi nghìn bảy trăm năm mươi đồng". */
export function amountInWords(amount) {
  let n = Math.round(Math.abs(num(amount)));
  if (n === 0) return 'Không đồng';
  const groups = [];
  while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000); }
  const words = [];
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    if (groups[i] === 0) continue;
    words.push(readGroup(groups[i], words.length > 0), SCALES[i]);
  }
  const s = words.filter(Boolean).join(' ');
  return `${s.charAt(0).toUpperCase()}${s.slice(1)} đồng`;
}
