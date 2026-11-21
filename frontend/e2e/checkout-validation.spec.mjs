// Kiểm tra dữ liệu ở trang thanh toán + bấm đặt hàng 2 lần.
import { test, expect, createProduct, fillCheckout, stockOf } from './helpers.mjs';

async function cartWith(page, product, qty = 1) {
  await page.goto('/help');
  await page.evaluate(({ p, qty }) => {
    localStorage.setItem('cart-store', JSON.stringify({ state: { items: [{ product: p._id, name: p.name, image: '', price: p.price, size: 'M', qty, stock: 10 }], coupon: null, discountAmount: 0 }, version: 0 }));
  }, { p: product, qty });
  await page.goto('/checkout');
}

test.describe('Thanh toán: kiểm tra dữ liệu', () => {
  test('Bấm "Đặt hàng" 2 lần liên tiếp → chỉ 1 đơn (kho chỉ trừ 1 lần)', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 10 }] });
    await cartWith(page, product);
    await fillCheckout(page, { email: 'double-e2e@example.test' });
    const btn = page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' });
    await btn.dblclick();
    await expect(page.getByText('Cảm ơn bạn đã đặt hàng!')).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(3000);
    expect(await stockOf(product._id, 'M')).toBe(9);
  });

  test('SĐT không hợp lệ → không tạo đơn, báo lỗi', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 10 }] });
    await cartWith(page, product);
    await fillCheckout(page, { phone: '12ab', email: 'phone-e2e@example.test' });
    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();
    await page.waitForTimeout(3000);
    await expect(page.getByText('Cảm ơn bạn đã đặt hàng!')).toHaveCount(0);
    expect(await stockOf(product._id, 'M')).toBe(10);
  });

  test('Email (đánh dấu bắt buộc *) để trống → báo lỗi ngay trên form', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 10 }] });
    await cartWith(page, product);
    await fillCheckout(page, { email: '' });
    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();
    await page.waitForTimeout(3000);
    const success = await page.getByText('Cảm ơn bạn đã đặt hàng!').count();
    expect(success, 'Đơn được tạo dù Email (bắt buộc) để trống').toBe(0);
  });

  test('Email sai định dạng → báo lỗi, không tạo đơn', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 10 }] });
    await cartWith(page, product);
    await fillCheckout(page, { email: 'khong-phai-email' });
    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();
    await page.waitForTimeout(3000);
    await expect(page.getByText('Cảm ơn bạn đã đặt hàng!')).toHaveCount(0);
  });
});
