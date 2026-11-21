// Khách đã đăng nhập: tự điền địa chỉ / SĐT, đặt hàng, xem đơn, shop hủy đơn → hoàn kho.
import { test, expect, createProduct, registerUser, seedLogin, openProduct, chooseSize, apiCall, stockOf, setOrderStatus, cartState } from './helpers.mjs';

const ADDRESS = { fullName: 'Tran Thi Kiem Thu', phone: '0912345678', street: '99 Pho Test', ward: 'Phường Ba Đình', district: '', province: 'Thành phố Hà Nội', isDefault: true };

test.describe('Thanh toán khi đã đăng nhập', () => {
  test('Tự điền địa chỉ mặc định → đặt hàng → chuyển tới chi tiết đơn → có trong Lịch sử đơn → shop hủy → hoàn kho', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 6 }] });
    const u = await registerUser();
    const upd = await apiCall('PUT', '/auth/me', { token: u.token, data: { name: 'Tran Thi Kiem Thu', phone: '0912345678', addresses: [ADDRESS] } });
    expect(upd.status, JSON.stringify(upd.body)).toBe(200);
    await seedLogin(page, u);

    await openProduct(page, product);
    await chooseSize(page, 'M');
    // tăng số lượng lên 2
    await page.locator('button', { hasText: /^\+$/ }).first().click();
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await page.getByRole('button', { name: 'XEM GIỎ HÀNG' }).click();
    await page.getByRole('link', { name: 'THANH TOÁN', exact: true }).click();
    await expect(page).toHaveURL(/\/checkout/);

    // Tự điền
    await expect(page.locator('[name="fullName"]')).toHaveValue(ADDRESS.fullName);
    await expect(page.locator('[name="phone"]')).toHaveValue(ADDRESS.phone);
    await expect(page.locator('[name="email"]')).toHaveValue(u.email);
    await expect(page.locator('[name="street"]')).toHaveValue(ADDRESS.street);
    await expect(page.locator('[name="province"]')).toHaveValue(ADDRESS.province, { timeout: 20_000 });
    await expect(page.locator('[name="ward"]')).toHaveValue(ADDRESS.ward);

    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();
    await expect(page).toHaveURL(/\/account\/orders\/[0-9a-f]{24}/, { timeout: 20_000 });
    const orderId = page.url().match(/orders\/([0-9a-f]{24})/)[1];
    expect((await cartState(page)).items).toHaveLength(0);
    await expect(page.getByText('Chờ xác nhận').first()).toBeVisible();
    await expect.poll(() => stockOf(product._id, 'M'), { timeout: 15_000 }).toBe(4);

    // Lịch sử đơn
    await page.goto('/account/orders');
    await expect(page.getByText(product.name).first()).toBeVisible({ timeout: 15_000 });

    // Khách không tự hủy được (chính sách shop) → API trả 403 rõ ràng
    const selfCancel = await apiCall('PUT', `/orders/${orderId}/cancel`, { token: u.token });
    expect(selfCancel.status).toBe(403);

    // Shop hủy đơn → kho được hoàn lại
    const c = await setOrderStatus(orderId, 'cancelled');
    expect(c.status, JSON.stringify(c.body)).toBe(200);
    await expect.poll(() => stockOf(product._id, 'M'), { timeout: 15_000 }).toBe(6);
    await page.goto(`/account/orders/${orderId}`);
    await expect(page.getByText('Đã hủy').first()).toBeVisible({ timeout: 15_000 });
  });

  test('Chưa đăng nhập: giỏ hàng → "Đăng nhập để thanh toán" → đăng nhập → quay lại /checkout, giỏ còn nguyên', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 3 }] });
    const u = await registerUser();
    await openProduct(page, product);
    await chooseSize(page, 'M');
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await page.getByRole('button', { name: 'XEM GIỎ HÀNG' }).click();
    await page.getByRole('link', { name: 'ĐĂNG NHẬP ĐỂ THANH TOÁN' }).click();
    await expect(page).toHaveURL(/\/auth\?from=(%2F|\/)checkout/);
    await page.getByRole('button', { name: 'Đăng nhập bằng mật khẩu' }).click();
    await page.locator('#pw-email').fill(u.email);
    await page.locator('#pw-password').fill(u.password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByText(product.name)).toBeVisible();
    await expect(page.locator('[name="email"]')).toHaveValue(u.email);
  });

  test('Token hết hạn / sai trong localStorage → đặt hàng vẫn thành công, KHÔNG bị đá sang /auth', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 3 }] });
    const u = await registerUser();
    await seedLogin(page, u);
    await openProduct(page, product);
    await chooseSize(page, 'M');
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await page.getByRole('button', { name: 'TIẾP TỤC MUA SẮM' }).click();

    // Làm hỏng token (giống token đã hết hạn)
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('auth-store'));
      s.state.token = 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IngiLCJleHAiOjF9.invalid';
      localStorage.setItem('auth-store', JSON.stringify(s));
    });
    await page.goto('/checkout');
    await expect(page.getByRole('heading', { name: 'THANH TOÁN', exact: true })).toBeVisible();
    const province = page.locator('[name="province"]');
    await expect.poll(() => province.locator('option').count(), { timeout: 20_000 }).toBeGreaterThan(30);
    await page.locator('[name="fullName"]').fill('Nguyen Van Het Han');
    await page.locator('[name="phone"]').fill('0987654321');
    await page.locator('[name="email"]').fill(u.email);
    await page.locator('[name="street"]').fill('1 Test');
    await province.selectOption({ index: 1 });
    await page.locator('[name="ward"]').selectOption({ index: 1 });
    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();

    // Đơn phải được tạo (khách vãng lai) hoặc báo lỗi rõ ràng — tuyệt đối không bị đẩy sang /auth sau khi đặt thành công
    await page.waitForTimeout(4_000);
    expect(page.url()).not.toMatch(/\/auth/);
    await expect(page.getByText('Cảm ơn bạn đã đặt hàng!')).toBeVisible();
    await expect.poll(() => stockOf(product._id, 'M'), { timeout: 15_000 }).toBe(2);
  });
});
