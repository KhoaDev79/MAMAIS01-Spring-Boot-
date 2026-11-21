// Playwright E2E — chạy trên stack LOCAL (xem frontend/e2e/README.txt).
//   E2E_BASE_URL  : website Next.js (mặc định http://localhost:3000)
//   E2E_API_URL   : backend Spring Boot (mặc định http://localhost:8080/api)
//   E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD : tài khoản admin TEST (tạo sản phẩm, mã giảm giá)
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1, // dùng chung dữ liệu + dev server compile theo yêu cầu → chạy tuần tự cho ổn định
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'e2e/.report' }]],
  outputDir: 'e2e/.results',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'vi-VN',
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
  },
  // E2E_CHANNEL=chrome → dùng Google Chrome đã cài trên máy (khi chưa tải được chromium của Playwright)
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], ...(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}) } }],
});
