// Hàm dùng chung cho các spec E2E. Mọi dữ liệu là dữ liệu TEST (email *@example.test, sản phẩm "E2E ...").
import { test as base, expect, request as pwRequest } from '@playwright/test';

export const API = (process.env.E2E_API_URL || 'http://localhost:8080/api').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'e2e-admin@example.test';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'E2eAdmin#2026';

export const rand = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

let apiCtx;
const api = async () => (apiCtx ??= await pwRequest.newContext());

async function call(method, path, { token, data, headers = {} } = {}) {
  const ctx = await api();
  const res = await ctx.fetch(`${API}${path}`, {
    method,
    data,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    failOnStatusCode: false,
  });
  let body = null;
  try { body = await res.json(); } catch { /* không phải JSON */ }
  return { status: res.status(), body };
}
export const apiCall = call;

let adminTokenCache;
export async function adminToken() {
  if (adminTokenCache) return adminTokenCache;
  const r = await call('POST', '/auth/login', { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  if (r.status !== 200 || r.body?.user?.role !== 'admin') {
    throw new Error(`Không đăng nhập được admin test ${ADMIN_EMAIL} (status ${r.status}). Xem e2e/README.txt`);
  }
  return (adminTokenCache = r.body.token);
}

/** Tạo sản phẩm test riêng cho mỗi spec (tồn kho biết trước, không đụng sản phẩm thật). */
export async function createProduct({ variants = [{ size: 'M', stock: 10 }], price = 200000, name } = {}) {
  const token = await adminToken();
  const r = await call('POST', '/products', {
    token,
    data: {
      name: name || `E2E TEE ${rand().toUpperCase()}`,
      description: 'San pham kiem thu tu dong',
      price,
      originalPrice: price,
      images: ['/next.svg'],
      category: 'TEES',
      gender: 'all',
      variants,
    },
  });
  expect(r.status, `tạo sản phẩm: ${JSON.stringify(r.body)}`).toBeLessThan(300);
  return r.body.product;
}

export async function getProduct(id) {
  const r = await call('GET', `/products/${id}`);
  return r.body?.product;
}
export const stockOf = async (id, size) => (await getProduct(id))?.variants?.find((v) => v.size === size)?.stock;

export async function createCoupon(overrides = {}) {
  const token = await adminToken();
  const code = `E2E${rand().toUpperCase()}`.slice(0, 20);
  const r = await call('POST', '/admin/coupons', {
    token,
    data: { code, description: 'E2E coupon', discountType: 'percent', discountValue: 10, minOrderValue: 0, isActive: true, ...overrides },
  });
  expect(r.status, `tạo coupon: ${JSON.stringify(r.body)}`).toBeLessThan(300);
  return r.body.coupon;
}

export async function setOrderStatus(orderId, orderStatus) {
  const token = await adminToken();
  return call('PUT', `/admin/orders/${orderId}/status`, { token, data: { orderStatus } });
}

/**
 * Tạo tài khoản khách test.
 * Đăng ký qua API / giao diện cần mã xác nhận gửi về email (không đọc được trong môi trường test) → tạo thẳng trong
 * PostgreSQL TEST (container E2E_PG_CONTAINER) với cùng mật khẩu băm của admin test, rồi đăng nhập qua API.
 */
const PG_CONTAINER = process.env.E2E_PG_CONTAINER || 'e2e-postgres';
export async function registerUser() {
  const email = `e2e-${rand()}@example.test`;
  // (không gọi /auth/register trước: mỗi lần gọi gửi 1 mã email và tính vào giới hạn gửi mã theo IP)
  {
    const { execFileSync } = await import('node:child_process');
    const id = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const sql = `INSERT INTO users (id, name, email, password_hash, role, auth_provider)
      SELECT '${id}', 'Khach Kiem Thu', '${email}', password_hash, 'user', 'local' FROM users WHERE email = '${ADMIN_EMAIL}';
      UPDATE users SET email_verified = true WHERE id = '${id}';`;
    execFileSync('docker', ['exec', '-i', PG_CONTAINER, 'sh', '-c', 'psql -q -v ON_ERROR_STOP=0 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'], { input: sql, stdio: ['pipe', 'ignore', 'ignore'] });
  }
  const l = await call('POST', '/auth/login', { data: { email, password: ADMIN_PASSWORD } });
  expect(l.status, `đăng nhập tài khoản test: ${JSON.stringify(l.body)}`).toBe(200);
  return { email, password: ADMIN_PASSWORD, token: l.body.token, user: l.body.user };
}

/** Đăng nhập "sẵn" bằng cách ghi auth-store vào localStorage (giống trạng thái sau khi đăng nhập). */
export async function seedLogin(page, { token }) {
  const me = await call('GET', '/auth/me', { token });
  const state = JSON.stringify({ state: { user: me.body.user, token }, version: 0 });
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('__e2e_seeded')) {
      localStorage.setItem('auth-store', s);
      sessionStorage.setItem('__e2e_seeded', '1');
    }
  }, state);
}

/** Chọn size trên trang chi tiết sản phẩm (dropdown tự vẽ). */
export async function chooseSize(page, size) {
  await page.getByRole('button', { name: /^Chọn size$/i }).click();
  await page.getByRole('button', { name: new RegExp(`^${size}$`) }).click();
}

export async function openProduct(page, product) {
  await page.goto(`/products/${product.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: product.name })).toBeVisible({ timeout: 30_000 });
}

/** Điền form thanh toán (tỉnh / phường chọn mục đầu tiên của danh sách MỚI). */
export async function fillCheckout(page, { fullName = 'Nguyen Van Test', phone = '0901234567', email, street = '12 Duong Kiem Thu' } = {}) {
  const f = (n) => page.locator(`[name="${n}"]`);
  await f('fullName').fill(fullName);
  await f('phone').fill(phone);
  if (email !== undefined) await f('email').fill(email);
  await f('street').fill(street);
  await pickFirstOption(page, f('province'));
  await pickFirstOption(page, f('ward'));
}

/**
 * Ô tỉnh / phường là ô gõ tìm (SearchSelect, role=combobox), không phải <select>: bấm mở danh sách, chờ danh sách tải
 * (tỉnh lấy từ API), chọn mục đầu. SearchSelect chọn ở sự kiện mousedown (trước khi ô nhập mất focus).
 */
export async function pickFirstOption(page, input) {
  await expect(input).toBeEnabled({ timeout: 20_000 });
  await input.click();
  const options = page.getByRole('listbox').getByRole('option');
  await expect.poll(() => options.count(), { timeout: 20_000 }).toBeGreaterThan(0);
  await options.first().dispatchEvent('mousedown');
  await expect(input).not.toHaveValue('');
}

/** Danh sách tỉnh đã tải xong (ô tỉnh hết chữ "Đang tải…"). */
export async function waitProvinces(page, input) {
  await expect(input).toBeEnabled({ timeout: 20_000 });
  await expect(input).not.toHaveAttribute('placeholder', /tải/i, { timeout: 20_000 });
}

export const cartState = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('cart-store') || '{"state":{"items":[]}}').state);

/**
 * Fixture: bỏ banner cookie (đã chọn "chỉ cần thiết") và ghi lại lỗi console / request lỗi để spec kiểm tra.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      try { localStorage.setItem('mm_tracking_consent', 'denied'); } catch { /* */ }
    });
    page.consoleErrors = [];
    page.failedResponses = [];
    page.on('console', (m) => { if (m.type() === 'error') page.consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => page.consoleErrors.push(`pageerror: ${e.message}`));
    page.on('response', (r) => {
      if (r.status() >= 400) page.failedResponses.push(`${r.status()} ${r.request().method()} ${r.url()}`);
    });
    await use(page);
  },
});
export { expect };
