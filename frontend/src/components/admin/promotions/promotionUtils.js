/** Hằng số + hàm dùng chung cho trang quản trị chương trình khuyến mãi. */

export const PROMO_TYPES = [
  { value: 'BLACK_FRIDAY', label: 'Black Friday' },
  { value: 'OUTLET', label: 'Outlet' },
  { value: 'SEASONAL', label: 'Seasonal Sale' },
  { value: 'FLASH', label: 'Flash Sale' },
  { value: 'HOLIDAY', label: 'Holiday Sale' },
  { value: 'CUSTOM', label: 'Custom' },
];

export const PROMO_STATUS = {
  DRAFT: { label: 'Bản nháp', dot: 'bg-[#BDBDBD]' },
  SCHEDULED: { label: 'Đã lên lịch', dot: 'bg-[#3B82F6]' },
  ACTIVE: { label: 'Đang chạy', dot: 'bg-green-500' },
  PAUSED: { label: 'Tạm dừng', dot: 'bg-amber-500' },
  ENDED: { label: 'Đã kết thúc', dot: 'bg-[#111]' },
};

export const DISCOUNT_TYPES = [
  { value: 'PERCENT', label: 'Giảm theo %', short: 'Theo %' },
  { value: 'FIXED', label: 'Giảm số tiền cố định', short: 'Số tiền' },
  { value: 'CUSTOM', label: 'Giảm riêng từng sản phẩm (%)', short: 'Riêng từng SP' },
];

const TZ = 'Asia/Ho_Chi_Minh';

/** ISO (UTC) → giá trị ô datetime-local theo GIỜ VIỆT NAM ("2026-11-27T00:00"). */
export const isoToVnInput = (iso) => {
  if (!iso) return '';
  return new Date(iso).toLocaleString('sv-SE', { timeZone: TZ, hour12: false }).replace(' ', 'T').slice(0, 16);
};

/** Giá trị ô datetime-local (hiểu là giờ Việt Nam, UTC+7, không đổi giờ mùa hè) → ISO UTC. '' → null. */
export const vnInputToIso = (value) => {
  if (!value) return null;
  const d = new Date(`${value}:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** "27/11/2026 00:00" theo giờ Việt Nam. */
export const formatVn = (iso) => (iso ? new Intl.DateTimeFormat('vi-VN', {
  timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
}).format(new Date(iso)) : '');

/** Giá niêm yết = max(giá gốc, giá đang bán) — giống server (PriceRules.listPrice). */
export const listPriceOf = (price, originalPrice) => (originalPrice && originalPrice > price ? originalPrice : price);

/**
 * Giá sau giảm DỰ KIẾN của 1 sản phẩm trong chương trình này — CÙNG quy tắc với server (PriceRules.promoPrice):
 * % làm tròn tới 1.000đ; chỉ áp khi thấp hơn giá đang bán và ≥ 1.000đ. Trả { final, applies, reason }.
 */
export const expectedPrice = ({ price, listPrice, customPrice }, discountType, discountValue) => {
  const v = Number(discountValue) || 0;
  let promo = null;
  if (customPrice !== '' && customPrice != null) promo = Number(customPrice);
  else if (discountType === 'PERCENT' && v > 0) promo = Math.round((listPrice * (100 - v)) / 100 / 1000) * 1000;
  else if (discountType === 'FIXED' && v > 0) promo = listPrice - v;
  if (promo == null || Number.isNaN(promo)) return { final: price, applies: false, reason: discountType === 'CUSTOM' ? 'Chưa chọn %' : '' };
  if (promo < 1000) return { final: price, applies: false, reason: 'Dưới 1.000đ' };
  if (promo >= listPrice) return { final: price, applies: false, reason: 'Không thấp hơn giá gốc' };
  if (promo >= price) return { final: price, applies: false, reason: 'Giữ giá đang giảm thủ công (thấp hơn)' };
  return { final: promo, applies: true, reason: '' };
};

export const percentOff = (list, price) => (list > 0 && price < list ? Math.round(((list - price) / list) * 100) : 0);

export const discountLabel = (p) => {
  if (p.discountType === 'PERCENT') return `-${p.discountValue}%`;
  if (p.discountType === 'FIXED') return `-${Number(p.discountValue).toLocaleString('vi-VN')}đ`;
  return 'Giảm riêng';
};

/** Các mức % admin chọn cho từng sản phẩm: 5%, 10% … 70%. */
export const ITEM_PERCENTS = Array.from({ length: 14 }, (_, i) => (i + 1) * 5);

/** Giá sau giảm `percent`% trên giá gốc, làm tròn tới 1.000đ (giống cách server tính kiểu %). */
export const priceForPercent = (listPrice, percent) => Math.max(1000, Math.round((listPrice * (100 - percent)) / 100 / 1000) * 1000);

/** Giá riêng đang lưu tương ứng mức % nào trong ITEM_PERCENTS (null = không khớp mức nào). */
export const percentOfCustom = (listPrice, customPrice) => {
  if (!customPrice) return null;
  return ITEM_PERCENTS.find((p) => priceForPercent(listPrice, p) === Number(customPrice)) ?? null;
};
