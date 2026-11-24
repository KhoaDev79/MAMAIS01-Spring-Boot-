/**
 * "Làm nóng" ảnh trên Cloudinary: tạo sẵn mọi cỡ ảnh website sẽ dùng cho TẤT CẢ ảnh hiện có (sản phẩm, bộ sưu tập,
 * ảnh vị trí website, bố cục Shop / The New / Trang chủ) → khách xem lần đầu không phải chờ Cloudinary tạo ảnh (~1 giây).
 * Ảnh mới tải lên được backend tự làm nóng (CloudinaryMedia.warm) — script này chỉ cần chạy 1 lần cho ảnh cũ,
 * hoặc sau khi đổi danh sách cỡ ảnh (src/lib/imageWidths.mjs).
 *
 * Chạy:  npm run warm-images                       (API mặc định http://localhost:8080/api)
 *        API_URL=https://<domain>/api npm run warm-images
 */
import cloudinaryLoader from '../src/lib/cloudinaryLoader.js';
import { ALL_WIDTHS, DEVICE_WIDTHS } from '../src/lib/imageWidths.mjs';

const API = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api').replace(/\/$/, '');
// f_auto: Cloudinary tạo riêng bản AVIF / WebP theo trình duyệt → làm nóng cả 2 loại phổ biến
const ACCEPTS = ['image/avif,image/webp,image/*,*/*;q=0.8', 'image/webp,image/*,*/*;q=0.8'];
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const CONCURRENCY = 6;

const get = async (path) => {
  try { const r = await fetch(`${API}${path}`); return r.ok ? r.json() : null; } catch { return null; }
};
const isImage = (u) => typeof u === 'string' && /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(u);

const urls = new Set();
const zoom = new Set(); // ảnh sản phẩm: thêm bản nét nhất (phóng to ở trang sản phẩm)
for (let page = 1; ; page++) {
  const d = await get(`/products?limit=100&page=${page}`);
  (d?.products || []).forEach((p) => (p.images || []).forEach((u) => { urls.add(u); zoom.add(u); }));
  if (!d || page >= (d.pagination?.pages || 1)) break;
}
(await get('/collections'))?.collections?.forEach((c) => urls.add(c.imageUrl));
Object.values((await get('/site-images'))?.images || {}).forEach((u) => urls.add(u));
(await get('/shop-layout'))?.layout?.blocks?.forEach((b) => (b.images || []).forEach((im) => urls.add(im.url)));
for (const page of ['home', 'the-new']) {
  (await get(`/page-layouts/${page}`))?.layout?.blocks?.forEach((b) => (b.media || []).forEach((m) => urls.add(m.url)));
}

const jobs = [];
for (const src of [...urls].filter(isImage)) {
  for (const w of ALL_WIDTHS) jobs.push(cloudinaryLoader({ src, width: w }));
  if (zoom.has(src)) for (const w of DEVICE_WIDTHS.slice(-2)) jobs.push(cloudinaryLoader({ src, width: w, quality: 90 }));
}
const tasks = [...new Set(jobs)].flatMap((u) => ACCEPTS.map((accept) => [u, accept]));
console.log(`${[...urls].filter(isImage).length} ảnh → ${tasks.length} lượt tải (${ALL_WIDTHS.length} cỡ × ${ACCEPTS.length} định dạng)`);

let done = 0, made = 0, failed = 0;
const started = Date.now();
async function worker() {
  while (tasks.length) {
    const [u, accept] = tasks.shift();
    try {
      const r = await fetch(u, { headers: { accept, 'user-agent': UA } });
      await r.arrayBuffer();
      if (!r.ok) failed++;
      else if (/desc=miss/.test(r.headers.get('server-timing') || '')) made++;
    } catch { failed++; }
    if (++done % 100 === 0) console.log(`  ${done} xong…`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log(`Xong ${done} lượt trong ${Math.round((Date.now() - started) / 1000)} giây — tạo mới ${made}, đã có sẵn ${done - made - failed}, lỗi ${failed}.`);
