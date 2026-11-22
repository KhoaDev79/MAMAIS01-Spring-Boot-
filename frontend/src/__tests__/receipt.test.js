import { describe, it, expect } from 'vitest';
import { receiptLines, canPrintReceipt, paymentName, amountInWords } from '@/utils/receipt';

const order = (over = {}) => ({
  orderStatus: 'confirmed', paymentMethod: 'cod', paymentStatus: 'pending',
  items: [{ name: 'Áo A', size: 'M', qty: 2, price: 300000 }, { name: 'Thắt lưng', size: 'ONE SIZE', qty: 1, price: 150000 }],
  itemsPrice: 750000, discountAmount: 0, memberDiscount: 0, shippingPrice: 0, totalPrice: 750000, ...over,
});

describe('Hóa đơn bán hàng', () => {
  it('dòng hàng: thành tiền = SL × đơn giá; ONE SIZE không in size', () => {
    const r = receiptLines(order());
    expect(r.items).toEqual([
      { name: 'Áo A', size: 'M', qty: 2, price: 300000, amount: 600000 },
      { name: 'Thắt lưng', size: '', qty: 1, price: 150000, amount: 150000 },
    ]);
    expect(r.qty).toBe(3);
    expect(r.subtotal).toBe(750000);
  });

  it('tách giảm theo mã và ưu đãi thành viên (discountAmount là tổng giảm)', () => {
    const r = receiptLines(order({ couponCode: 'SALE10', discountAmount: 120000, memberDiscount: 45000, memberTier: 'GOLD', totalPrice: 630000 }));
    expect(r.couponDiscount).toBe(75000);
    expect(r.couponCode).toBe('SALE10');
    expect(r.memberDiscount).toBe(45000);
    expect(r.memberTier).toBe('Vàng');
    expect(r.subtotal - r.couponDiscount - r.memberDiscount + r.shipping).toBe(r.total);
  });

  it('COD chưa thu → còn phải thu = tổng; đã thanh toán → 0', () => {
    expect(receiptLines(order()).due).toBe(750000);
    expect(receiptLines(order({ paymentStatus: 'paid' }))).toMatchObject({ paid: true, due: 0 });
    expect(receiptLines(order({ paymentMethod: 'bank_transfer', paymentStatus: 'paid' })).due).toBe(0);
  });

  it('in được mọi đơn trừ đơn đã hủy; tên hình thức thanh toán', () => {
    expect(canPrintReceipt(order())).toBe(true);
    expect(canPrintReceipt(order({ orderStatus: 'pending' }))).toBe(true);
    expect(canPrintReceipt(order({ orderStatus: 'cancelled' }))).toBe(false);
    expect(paymentName('cod')).toBe('Tiền mặt khi nhận hàng (COD)');
    expect(paymentName('bank_transfer')).toBe('Chuyển khoản ngân hàng');
  });
});


describe('amountInWords', () => {
  it('đọc số tiền bằng chữ tiếng Việt', () => {
    expect(amountInWords(0)).toBe('Không đồng');
    expect(amountInWords(15000)).toBe('Mười lăm nghìn đồng');
    expect(amountInWords(21000)).toBe('Hai mươi mốt nghìn đồng');
    expect(amountInWords(105000)).toBe('Một trăm linh năm nghìn đồng');
    expect(amountInWords(1005000)).toBe('Một triệu không trăm linh năm nghìn đồng');
    expect(amountInWords(2120750)).toBe('Hai triệu một trăm hai mươi nghìn bảy trăm năm mươi đồng');
    expect(amountInWords(3000000)).toBe('Ba triệu đồng');
    expect(amountInWords(1200000000)).toBe('Một tỷ hai trăm triệu đồng');
  });
});
