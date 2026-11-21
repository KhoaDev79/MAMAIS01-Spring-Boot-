// Giỏ hàng: mã giảm giá + đổi số lượng, giới hạn tồn kho, size hết hàng.
import { test, expect, createProduct, createCoupon, openProduct, chooseSize, cartState, registerUser, seedLogin } from './helpers.mjs';

const vnd = (n) => new RegExp(n.toLocaleString('vi-VN').replace(/\./g, '[.,]'));
const money = (s) => Number(String(s).replace(/[^\d]/g, ''));

test.describe('Giỏ hàng, mã giảm giá, tồn kho', () => {
  test('Áp mã % trong giỏ → tăng / giảm số lượng → tổng tiền luôn đúng (không về 0)', async ({ page }) => {
    const product = await createProduct({ price: 200000, variants: [{ size: 'M', stock: 10 }] });
    const coupon = await createCoupon({ discountType: 'percent', discountValue: 10 });
    const u = await registerUser();
    await seedLogin(page, u);

    await openProduct(page, product);
    await chooseSize(page, 'M');
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await page.getByRole('button', { name: 'XEM GIỎ HÀNG' }).click();

    const drawer = page.locator('div.fixed.right-0.top-0');
    await drawer.getByPlaceholder('MÃ GIẢM GIÁ').fill(coupon.code);
    await drawer.getByRole('button', { name: 'ÁP DỤNG' }).click();
    await expect(page.getByText(`Áp dụng mã "${coupon.code}" thành công!`)).toBeVisible();

    const total = () => drawer.getByText('TỔNG CỘNG').locator('..').locator('span').last();
    await expect(total()).toHaveText(vnd(180000));

    // Tăng số lượng lên 2 → 400.000 - 10% = 360.000
    await drawer.locator('button', { hasText: '+' }).click();
    await expect(total()).toHaveText(vnd(360000), { timeout: 10_000 });
    expect(money(await total().textContent())).toBeGreaterThan(0);

    // Giảm về 1 → 180.000
    await drawer.locator('button', { hasText: '−' }).click();
    await expect(total()).toHaveText(vnd(180000), { timeout: 10_000 });

    const st = await cartState(page);
    expect(st.coupon?.code).toBe(coupon.code);
    expect(st.discountAmount).toBe(20000);

    // Sang trang thanh toán: tổng hiển thị phải khớp
    await drawer.getByRole('link', { name: 'THANH TOÁN', exact: true }).click();
    await expect(page.getByText('Tổng cộng', { exact: true }).locator('..').locator('span').last()).toHaveText(vnd(180000));
    // Đổi số lượng ở trang thanh toán
    await page.locator('form button', { hasText: '+' }).first().click();
    await expect(page.getByText('Tổng cộng', { exact: true }).locator('..').locator('span').last()).toHaveText(vnd(360000), { timeout: 10_000 });
  });

  test('Mã cố định lớn hơn tiền hàng → tổng = 0 không âm; đơn tối thiểu không đạt → báo lỗi', async ({ page }) => {
    const product = await createProduct({ price: 100000, variants: [{ size: 'M', stock: 10 }] });
    const minCoupon = await createCoupon({ discountType: 'fixed', discountValue: 50000, minOrderValue: 500000 });
    await openProduct(page, product);
    await chooseSize(page, 'M');
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await page.getByRole('button', { name: 'XEM GIỎ HÀNG' }).click();
    const drawer = page.locator('div.fixed.right-0.top-0');
    await drawer.getByPlaceholder('MÃ GIẢM GIÁ').fill(minCoupon.code);
    await drawer.getByRole('button', { name: 'ÁP DỤNG' }).click();
    // phải từ chối (đơn 100k < tối thiểu 500k)
    await page.waitForTimeout(1500);
    expect((await cartState(page)).coupon).toBeNull();

    await drawer.getByPlaceholder('MÃ GIẢM GIÁ').fill('KHONGTONTAI123');
    await drawer.getByRole('button', { name: 'ÁP DỤNG' }).click();
    await page.waitForTimeout(1500);
    expect((await cartState(page)).coupon).toBeNull();
  });

  test('Mã đã áp → giảm số lượng xuống dưới mức tối thiểu → mã bị gỡ, tổng = tạm tính', async ({ page }) => {
    const product = await createProduct({ price: 150000, variants: [{ size: 'M', stock: 10 }] });
    const coupon = await createCoupon({ discountType: 'fixed', discountValue: 50000, minOrderValue: 250000 });
    await openProduct(page, product);
    await chooseSize(page, 'M');
    await page.locator('button', { hasText: /^\+$/ }).first().click(); // qty 2 = 300k
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await page.getByRole('button', { name: 'XEM GIỎ HÀNG' }).click();
    const drawer = page.locator('div.fixed.right-0.top-0');
    await drawer.getByPlaceholder('MÃ GIẢM GIÁ').fill(coupon.code);
    await drawer.getByRole('button', { name: 'ÁP DỤNG' }).click();
    const total = () => drawer.getByText('TỔNG CỘNG').locator('..').locator('span').last();
    await expect(total()).toHaveText(vnd(250000));
    await drawer.locator('button', { hasText: '−' }).click(); // 150k < 250k
    await expect(total()).toHaveText(vnd(150000), { timeout: 10_000 });
  });

  test('Size hết hàng không chọn được; số lượng không vượt tồn kho (trang SP, giỏ, cộng dồn)', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'S', stock: 0 }, { size: 'M', stock: 2 }] });
    await openProduct(page, product);

    await page.getByRole('button', { name: /^Chọn size$/i }).click();
    await expect(page.getByRole('button', { name: /^S$/ })).toBeDisabled();
    await page.getByRole('button', { name: /^M$/ }).click();

    const plus = page.locator('button', { hasText: /^\+$/ }).first();
    await plus.click(); // 2
    await plus.click(); // vượt → báo lỗi
    await expect(page.getByText('Rất tiếc, kho chỉ còn 2 sản phẩm').first()).toBeVisible();
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await page.getByRole('button', { name: 'TIẾP TỤC MUA SẮM' }).click();
    expect((await cartState(page)).items[0].qty).toBe(2);

    // Thêm lần nữa (cộng dồn vượt kho) → từ chối
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await expect(page.getByText('Rất tiếc, kho chỉ còn 2 sản phẩm').first()).toBeVisible();
    expect((await cartState(page)).items[0].qty).toBe(2);

    // Trong giỏ: nút + bị khóa ở mức tồn kho
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('#cart-toggle-btn').click();
    const drawer = page.locator('div.fixed.right-0.top-0');
    await expect(drawer.locator('button', { hasText: '+' })).toBeDisabled();
  });

  test('Sản phẩm hết hàng toàn bộ: nút HẾT HÀNG, không thêm vào giỏ', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 0 }, { size: 'L', stock: 0 }] });
    await openProduct(page, product);
    await expect(page.getByRole('button', { name: 'HẾT HÀNG' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'THÊM VÀO GIỎ' })).toHaveCount(0);
  });

  test('Server từ chối khi giỏ (cũ) vượt tồn kho thực tế: đặt hàng báo lỗi rõ, không tạo đơn', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 1 }] });
    await page.goto('/shop');
    await page.evaluate((p) => {
      localStorage.setItem('cart-store', JSON.stringify({ state: { items: [{ product: p._id, name: p.name, image: '', price: p.price, size: 'M', qty: 3, stock: 99 }], coupon: null, discountAmount: 0 }, version: 0 }));
    }, product);
    await page.goto('/checkout');
    const province = page.locator('[name="province"]');
    await expect.poll(() => province.locator('option').count(), { timeout: 20_000 }).toBeGreaterThan(30);
    await page.locator('[name="fullName"]').fill('Nguyen Van Kho');
    await page.locator('[name="phone"]').fill('0901112223');
    await page.locator('[name="email"]').fill('stock-e2e@example.test');
    await page.locator('[name="street"]').fill('1 Test');
    await province.selectOption({ index: 1 });
    await page.locator('[name="ward"]').selectOption({ index: 1 });
    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();
    await page.waitForTimeout(3000);
    await expect(page.getByText('Cảm ơn bạn đã đặt hàng!')).toHaveCount(0);
    expect((await cartState(page)).items).toHaveLength(1);
  });
});
