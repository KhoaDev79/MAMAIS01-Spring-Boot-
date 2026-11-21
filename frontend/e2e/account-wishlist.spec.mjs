// Trang tài khoản: hồ sơ, địa chỉ, đổi mật khẩu; Yêu thích (trái tim + /wishlist).
import { test, expect, createProduct, registerUser, seedLogin, openProduct, apiCall } from './helpers.mjs';

test.describe('Tài khoản & Yêu thích', () => {
  test('Sửa họ tên + thêm số điện thoại → lưu, tải lại vẫn còn', async ({ page }) => {
    const u = await registerUser();
    await seedLogin(page, u);
    await page.goto('/account/profile');
    await page.getByRole('button', { name: /^Họ và tên/ }).click();
    const name = page.getByRole('dialog').getByLabel('Họ và tên');
    await name.fill('Le Van Moi');
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByText('Đã cập nhật').first()).toBeVisible();

    await page.getByRole('button', { name: /^Số điện thoại/ }).click();
    await page.getByRole('dialog').getByLabel('Số điện thoại').fill('0901 234 567');
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByText('Đã cập nhật').first()).toBeVisible();

    await page.reload();
    await expect(page.getByRole('button', { name: /^Họ và tên/ })).toContainText('Le Van Moi');
    const me = await apiCall('GET', '/auth/me', { token: u.token });
    expect(me.body.user.name).toBe('Le Van Moi');
    expect(me.body.user.phone.replace(/\D/g, '')).toBe('0901234567');
  });

  test('Thêm 2 địa chỉ liên tiếp rồi xóa nhanh → danh sách đúng, khớp server', async ({ page }) => {
    const u = await registerUser();
    await seedLogin(page, u);
    await page.goto('/account/addresses');
    await expect(page.getByText('Bạn chưa lưu địa chỉ nào')).toBeVisible();

    const addOne = async (street) => {
      await page.getByRole('button', { name: /Thêm địa chỉ/ }).first().click();
      const d = page.getByRole('dialog');
      await d.locator('#ad-name').fill('Nguoi Nhan Test');
      await d.locator('#ad-phone').fill('0909000111');
      await expect.poll(() => d.locator('#ad-province option').count(), { timeout: 20_000 }).toBeGreaterThan(30);
      await d.locator('#ad-province').selectOption({ index: 1 });
      await d.locator('#ad-ward').selectOption({ index: 1 });
      await d.locator('#ad-street').fill(street);
      await d.getByRole('button', { name: 'Lưu địa chỉ' }).click();
      await expect(d).toBeHidden();
    };
    await addOne('1 Duong A');
    await addOne('2 Duong B');
    await expect(page.getByText('1 Duong A')).toBeVisible();
    await expect(page.getByText('2 Duong B')).toBeVisible();

    // Xóa nhanh cả 2
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Xóa' }).first().click();
      await page.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click();
    }
    await expect(page.getByText('Bạn chưa lưu địa chỉ nào')).toBeVisible({ timeout: 10_000 });
    const me = await apiCall('GET', '/auth/me', { token: u.token });
    expect(me.body.user.addresses ?? []).toHaveLength(0);
  });

  test('Đổi mật khẩu → vẫn ở trong (token mới) → token cũ bị vô hiệu, mật khẩu cũ không đăng nhập được', async ({ page }) => {
    const u = await registerUser();
    await seedLogin(page, u);
    await page.goto('/account/security');
    // token cũ cấp ở giây trước (server so sánh theo giây; xem ghi chú trong báo cáo)
    await page.waitForTimeout(1100);
    await page.locator('#pw-current').fill(u.password);
    await page.locator('#pw-new').fill('MatKhauMoi#456');
    await page.locator('#pw-confirm').fill('MatKhauMoi#456');
    await page.getByRole('button', { name: 'Cập nhật mật khẩu' }).click();
    await expect(page.getByText('Đổi mật khẩu thành công')).toBeVisible();

    // Vẫn ở trang tài khoản sau khi tải lại
    await page.reload();
    await expect(page).toHaveURL(/\/account\/security/);

    // Token cũ bị từ chối
    await expect.poll(async () => (await apiCall('GET', '/auth/me', { token: u.token })).status).toBe(401);
    expect((await apiCall('POST', '/auth/login', { data: { email: u.email, password: u.password } })).status).toBe(401);
    expect((await apiCall('POST', '/auth/login', { data: { email: u.email, password: 'MatKhauMoi#456' } })).status).toBe(200);
  });

  test('Trái tim Yêu thích: chưa đăng nhập → sang /auth; đăng nhập → thêm, /wishlist có SP, bỏ → mất', async ({ page }) => {
    const product = await createProduct();
    await openProduct(page, product);
    await page.getByRole('button', { name: 'Thêm vào Yêu thích' }).click();
    await expect(page).toHaveURL(/\/auth\?from=/);

    const u = await registerUser();
    await seedLogin(page, u);
    await openProduct(page, product);
    await page.getByRole('button', { name: 'Thêm vào Yêu thích' }).click();
    await expect(page.getByRole('button', { name: 'Bỏ khỏi Yêu thích' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Đã thêm vào Yêu thích')).toBeVisible();

    await page.goto('/wishlist');
    await expect(page.getByText(product.name)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Xóa', exact: true }).click();
    await expect(page.getByText('Bạn chưa thêm sản phẩm yêu thích nào')).toBeVisible();

    // Trang sản phẩm phản ánh đúng trạng thái đã bỏ
    await openProduct(page, product);
    await expect(page.getByRole('button', { name: 'Thêm vào Yêu thích' })).toHaveAttribute('aria-pressed', 'false');
  });

  test('/wishlist khi chưa đăng nhập → chuyển sang đăng nhập', async ({ page }) => {
    await page.goto('/wishlist');
    await expect(page).toHaveURL(/\/auth/);
  });
});
