// Đăng ký / đăng nhập / đăng xuất / quay lại trang "from" / chống open redirect.
import { test, expect, registerUser, rand, apiCall } from './helpers.mjs';

async function loginWithPassword(page, email, password) {
  await page.getByRole('button', { name: 'Đăng nhập bằng mật khẩu' }).click();
  await page.locator('#pw-email').fill(email);
  await page.locator('#pw-password').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
}

test.describe('Tài khoản: đăng ký, đăng nhập, đăng xuất', () => {
  test('Email mới ở /auth → sang bước đăng ký / nhập mã (không kẹt, không lỗi)', async ({ page }) => {
    await page.goto('/auth');
    await page.locator('#login-email').fill(`e2e-${rand()}@example.test`);
    await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    // Luồng cũ: "Hoàn tất đăng ký" (họ, tên) trước; luồng mới: gửi mã ngay → "Nhập mã xác nhận"
    await expect(page.getByRole('heading', { name: /Hoàn tất đăng ký của bạn|Nhập mã xác nhận/ })).toBeVisible();
  });

  test('Email sai định dạng → báo lỗi', async ({ page }) => {
    await page.goto('/auth');
    await page.locator('#login-email').fill('khong-phai-email');
    await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
    await expect(page.getByText('Vui lòng nhập email hợp lệ')).toBeVisible();
  });

  test('Tài khoản test → đăng nhập mật khẩu → đăng xuất → sai mật khẩu báo lỗi', async ({ page }) => {
    const u = await registerUser();
    await page.goto('/auth');
    await loginWithPassword(page, u.email, u.password);
    await expect(page).toHaveURL((url) => url.pathname === '/');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('auth-store') || '{}').state?.token)).toBeTruthy();

    // Đăng xuất từ trang tài khoản
    await page.goto('/account');
    await page.getByRole('button', { name: 'Đăng xuất' }).first().click();
    await page.getByRole('button', { name: 'Đăng xuất' }).last().click();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('auth-store') || '{}').state?.token ?? null)).toBeNull();

    // Sai mật khẩu
    await page.goto('/auth');
    await loginWithPassword(page, u.email, 'SaiMatKhau#1');
    await expect(page.getByText('Email hoặc mật khẩu không đúng')).toBeVisible();
    await expect(page).toHaveURL(/\/auth/);
  });

  test('Đăng nhập từ /auth?from=/account/orders quay lại đúng trang đó', async ({ page }) => {
    const u = await registerUser();
    await page.goto('/auth?from=/account/orders');
    await loginWithPassword(page, u.email, u.password);
    await expect(page).toHaveURL(/\/account\/orders/);
  });

  for (const evil of ['//example.com', '/\\example.com', 'https://example.com', 'javascript:alert(1)']) {
    test(`Open redirect bị chặn: from=${evil}`, async ({ page }) => {
      const u = await registerUser();
      await page.goto(`/auth?from=${encodeURIComponent(evil)}`);
      await loginWithPassword(page, u.email, u.password);
      await page.waitForTimeout(2_000);
      expect(new URL(page.url()).host).toBe(new URL(test.info().project.use.baseURL).host);
    });
  }

  test('Đăng nhập sai quá nhiều lần → bị khóa tạm, có thông báo rõ ràng (không treo)', async ({ page }) => {
    const u = await registerUser();
    for (let i = 0; i < 5; i++) {
      await apiCall('POST', '/auth/login', { data: { email: u.email, password: `wrong-${i}` } });
    }
    await page.goto('/auth');
    await loginWithPassword(page, u.email, u.password);
    await expect(page.locator('div[role=alert]:not(#__next-route-announcer__)')).toBeVisible();
    await expect(page.locator('div[role=alert]:not(#__next-route-announcer__)')).not.toHaveText('Email hoặc mật khẩu không đúng');
  });
});
