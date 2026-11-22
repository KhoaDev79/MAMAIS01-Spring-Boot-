// Logo cho EMAIL: PNG nền trong suốt (Gmail / Outlook không hiển thị SVG, và không có font riêng).
// Dùng bản ngang cỡ nhỏ (nét thanh vững), ảnh gấp đôi kích thước hiển thị (220 px) để nét trên màn hình retina.
// Chạy trong thư mục frontend: node scripts/brand/email_logo.cjs
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const SRC = path.join(__dirname, '../../public/brand/mamae-atelier-horizontal-small-black.svg');
const OUT = path.join(__dirname, '../../../backend/src/main/resources/email/brand-logo.png');
const WIDTH = 440; // = 2 × 220 px hiển thị trong email
(async () => {
  const svg = fs.readFileSync(SRC, 'utf8');
  const [, , , vw, vh] = svg.match(/viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/).map(Number);
  const height = Math.round(WIDTH * vh / vw);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: WIDTH, height } });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace(/ width="[\d.]+" height="[\d.]+"/, ` width="${WIDTH}" height="${height}"`)}</body></html>`);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await p.screenshot({ path: OUT, omitBackground: true });
  await b.close();
  console.log(`email logo ${WIDTH}x${height} → ${OUT}`);
})();
