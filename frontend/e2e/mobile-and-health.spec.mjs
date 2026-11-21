// Điện thoại (390x844) + lỗi console / request lỗi trên các trang chính.
import { test, expect, createProduct, openProduct, chooseSize } from './helpers.mjs';

test.describe('Điện thoại 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('Header, giỏ hàng, thanh toán dùng được; không tràn ngang', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 5 }] });
    for (const path of ['/', '/shop', `/products/${product.slug}`, '/auth', '/help']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle').catch(() => {});
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `tràn ngang ở ${path}`).toBeLessThanOrEqual(1);
    }
    await openProduct(page, product);
    await chooseSize(page, 'M');
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await page.getByRole('button', { name: 'XEM GIỎ HÀNG' }).click();
    const drawer = page.locator('div.fixed.right-0.top-0');
    await expect(drawer).toBeVisible();
    const box = await drawer.boundingBox();
    expect(Math.round(box.width)).toBeLessThanOrEqual(390);
    await drawer.getByRole('button').first().click(); // đóng
    await expect(drawer).toBeHidden();

    // Nút giỏ hàng trên header điện thoại (header ẩn khi cuộn xuống → cuộn lên đầu trang như người dùng)
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('#cart-toggle-btn')).toBeInViewport();
    await page.locator('#cart-toggle-btn').click();
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button').first().click();

    await page.goto('/checkout');
    await expect(page.getByRole('heading', { name: 'THANH TOÁN', exact: true })).toBeVisible();
    const submit = page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' });
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, 'tràn ngang ở /checkout').toBeLessThanOrEqual(1);
  });
});

test.describe('Sức khỏe trang: lỗi console / request 4xx-5xx bất thường', () => {
  const IGNORE = [/favicon/, /_next\/webpack-hmr/, /__nextjs/, /Download the React DevTools/];
  for (const path of ['/', '/shop', '/collections', '/the-new', '/help', '/auth', '/privacy', '/products/__PRODUCT__']) {
    test(`Trang ${path} không có lỗi console / request lỗi`, async ({ page }) => {
      let target = path;
      if (path.includes('__PRODUCT__')) target = `/products/${(await createProduct()).slug}`;
      await page.goto(target);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(1500);
      const errors = page.consoleErrors.filter((e) => !IGNORE.some((r) => r.test(e)));
      const failed = page.failedResponses.filter((e) => !IGNORE.some((r) => r.test(e)));
      expect.soft(failed, 'request lỗi').toEqual([]);
      expect.soft(errors, 'lỗi console').toEqual([]);
    });
  }

  test('Sản phẩm không tồn tại → trang 404 thật', async ({ page }) => {
    const res = await page.goto('/products/khong-ton-tai-e2e-xyz');
    expect(res.status()).toBe(404);
  });
});
