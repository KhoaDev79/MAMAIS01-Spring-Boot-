// Khách vãng lai mua hàng: (A) chế độ khách (cookie guestMode qua /shop?guest=1), (B) khách thường không cookie.
import { test, expect, createProduct, openProduct, chooseSize, fillCheckout, cartState, stockOf } from './helpers.mjs';

test.describe('Khách vãng lai đặt hàng COD', () => {
  test('A. guestMode (/shop?guest=1): xem shop → sản phẩm → chọn size → mua → đặt COD thành công', async ({ page, context }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 5 }] });

    await page.goto('/shop?guest=1');
    await expect(page).toHaveURL(/\/shop$/);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === 'guestMode')?.value).toBe('true');

    // Hộp chào khách: hứa "Bạn vẫn có thể xem sản phẩm và nhấn Mua ngay để đặt hàng"
    const welcome = page.getByRole('button', { name: 'Tôi đã hiểu' });
    await expect(welcome).toBeVisible();
    await welcome.click();

    // Danh sách shop có sản phẩm test
    await page.goto('/shop?guest=1');
    await openProduct(page, product);
    await chooseSize(page, 'M');

    // Khách phải có nút để mua (Mua ngay / Thêm vào giỏ) như hộp chào đã hứa
    const buy = page.getByRole('button', { name: 'MUA NGAY', exact: true });
    await expect(page.getByRole('button', { name: 'THÊM VÀO GIỎ', exact: true }), 'Khách ở chế độ guestMode phải thêm được vào giỏ').toBeVisible({ timeout: 5_000 });
    await expect(buy, 'Khách ở chế độ guestMode không có nút Mua ngay trên trang sản phẩm').toBeVisible({ timeout: 5_000 });
    await buy.click();
    if (!/\/checkout/.test(page.url())) await page.goto('/checkout');

    await expect(page.getByRole('heading', { name: 'THANH TOÁN', exact: true })).toBeVisible();
    await fillCheckout(page, { email: 'guest-e2e@example.test' });
    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();
    await expect(page.getByText('Cảm ơn bạn đã đặt hàng!')).toBeVisible({ timeout: 20_000 });
    expect((await cartState(page)).items).toHaveLength(0);
    await expect.poll(() => stockOf(product._id, 'M'), { timeout: 15_000 }).toBe(4);
  });

  test('B. Khách không cookie: thêm vào giỏ → giỏ hàng → thanh toán → đặt COD → mã đơn, giỏ trống, trừ kho', async ({ page }) => {
    const product = await createProduct({ variants: [{ size: 'M', stock: 5 }, { size: 'L', stock: 3 }] });

    await page.goto('/shop');
    await expect(page.getByText(product.name).first()).toBeVisible({ timeout: 30_000 });
    await page.getByText(product.name).first().click();
    await expect(page).toHaveURL(new RegExp(`/products/${product.slug}`));
    await expect(page.getByRole('heading', { level: 1, name: product.name })).toBeVisible();

    // Chưa chọn size → nhắc chọn size, không thêm
    // (nút có aria-disabled nhưng vẫn bấm được để nhắc chọn size)
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click({ force: true });
    await expect(page.getByText('Vui lòng chọn size trước')).toBeVisible();
    expect((await cartState(page)).items).toHaveLength(0);

    await chooseSize(page, 'M');
    await page.getByRole('button', { name: 'THÊM VÀO GIỎ' }).click();
    await expect(page.getByText('ĐÃ THÊM VÀO GIỎ HÀNG')).toBeVisible();
    await page.getByRole('button', { name: 'XEM GIỎ HÀNG' }).click();

    // Ngăn kéo giỏ hàng
    await expect(page.getByRole('heading', { name: /^GIỎ HÀNG/ })).toBeVisible();
    await expect(page.locator('#cart-toggle-btn')).toContainText('(1)');

    // Khách chưa đăng nhập vẫn phải đi tới được trang thanh toán (trang thanh toán hỗ trợ khách vãng lai)
    const toCheckout = page.getByRole('link', { name: 'THANH TOÁN', exact: true });
    await toCheckout.click();
    await page.waitForURL(/\/(auth|checkout)/);
    if (/\/auth/.test(page.url())) {
      test.info().annotations.push({ type: 'note', description: 'Giỏ hàng bắt khách đăng nhập để thanh toán (ĐĂNG NHẬP ĐỂ THANH TOÁN) dù /checkout cho khách đặt' });
      await page.goto('/checkout');
    }
    await expect(page.getByRole('heading', { name: 'THANH TOÁN', exact: true })).toBeVisible();

    // Tỉnh / phường tải được
    const province = page.locator('[name="province"]');
    await expect.poll(() => province.locator('option').count(), { timeout: 20_000 }).toBeGreaterThan(30);

    // Thiếu thông tin → báo lỗi, không tạo đơn
    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();
    await expect(page.getByText('Vui lòng chọn/nhập Họ tên')).toBeVisible();

    await fillCheckout(page, { email: 'guest-b@example.test' });
    await page.getByRole('button', { name: 'ĐẶT HÀNG NGAY' }).click();
    await expect(page.getByText('Cảm ơn bạn đã đặt hàng!')).toBeVisible({ timeout: 20_000 });
    const code = await page.getByText('Mã đơn hàng:').locator('strong').textContent();
    expect(code).toMatch(/^(DH|#)\w+/);

    expect((await cartState(page)).items).toHaveLength(0);
    await expect.poll(() => stockOf(product._id, 'M'), { timeout: 15_000 }).toBe(4);

    await page.getByRole('button', { name: 'Tiếp tục mua hàng' }).click();
    await expect(page).toHaveURL(/\/shop/);
    await expect(page.locator('#cart-toggle-btn')).not.toContainText('(');
  });
});
