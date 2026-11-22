// Ảnh đại diện mạng xã hội 1080×1080 từ logo xếp tầng bản cỡ nhỏ (đọc rõ khi hiện ~100 px).
// Chạy trong thư mục frontend: node scripts/brand/avatars.cjs
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const B = path.join(__dirname, '../../public/brand');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  for (const [bg, file, out] of [['#FFFFFF', 'mamae-atelier-stacked-small-black.svg', 'mamae-atelier-avatar-white.png'],
    ['#111111', 'mamae-atelier-stacked-small-white.svg', 'mamae-atelier-avatar-black.png']]) {
    const svg = fs.readFileSync(path.join(B, file), 'utf8').replace(/ width="[\d.]+" height="[\d.]+"/, ' width="760"');
    await p.setContent(`<html><body style="margin:0;background:${bg};display:flex;align-items:center;justify-content:center;width:1080px;height:1080px">${svg}</body></html>`);
    await p.screenshot({ path: path.join(B, out) });
  }
  await b.close();
})();
