/**
 * Bố cục lưới kiểu tạp chí trang Shop (chỉ là giao diện, thứ tự sản phẩm giữ nguyên như API trả về).
 *
 * Trang chia thành các KHỐI, cách nhau khoảng trống lớn; trong 1 khối các hàng sát hơn:
 *   grid2        2 hàng × 4 thẻ (8 sản phẩm)
 *   grid1        1 hàng × 4 thẻ
 *   featureLeft  [ô ảnh lớn 2 cột | 2 thẻ]   — ô ảnh lớn = ảnh thứ 2 (cận cảnh) của sản phẩm đầu khối, không chữ
 *   featureRight [2 thẻ | ô ảnh lớn 2 cột]
 *   big          2 sản phẩm lớn, mỗi thẻ nửa màn hình
 *   rail         dải sản phẩm kéo / vuốt ngang (mặc định 8, nhận thêm món dư ở cuối)
 *   row          1 hàng 1–3 thẻ chia đều bề ngang (chỉ khi cả danh sách quá ít)
 *   strip        dải 4 ảnh lookbook (không phải sản phẩm)
 *
 * Thứ tự khối là 1 chuỗi KHÔNG lặp lại: khối lưới (grid) xen khối đặc biệt, không đoạn 3 khối nào xuất hiện 2 lần
 * (test kiểm tra), đủ cho hơn 100 sản phẩm — tối đa 1 trang Shop.
 *
 * KHÔNG ĐỂ LẺ: không hàng nào thiếu ô, không món nào đứng 1 mình. Khi sắp hết danh sách:
 *   - còn vừa đúng khối kế tiếp → dùng khối đó;
 *   - lấy khối kế tiếp mà còn dư 1–3 món (không đủ 1 hàng) hoặc không đủ món cho khối → gom TẤT CẢ phần còn lại vào
 *     khối cuối: 4 hoặc 8 món → lưới 1 / 2 hàng; 2 món → 2 sản phẩm lớn (hoặc giữ ô ảnh lớn); còn lại → dải kéo ngang
 *     (nối luôn vào dải kéo ngang ngay trước nếu có).
 */
export const BLOCK_SEQUENCE = [
  'grid2', 'featureLeft', 'grid1', 'big', 'strip', 'grid2',
  'rail', 'grid2', 'featureRight', 'grid2', 'big', 'grid2',
  'featureRight', 'grid1', 'big', 'grid1', 'featureRight', 'grid2',
  'featureLeft', 'grid2', 'rail', 'grid1', 'featureLeft', 'grid2',
];

export const SIZE = { grid2: 8, grid1: 4, featureLeft: 2, featureRight: 2, big: 2, rail: 8 };
const SPECIAL_2 = ['featureLeft', 'featureRight', 'big'];
/** Sau chuỗi soạn sẵn (danh sách rất dài): xen kẽ lưới 2 hàng và dải kéo ngang. */
const fallbackType = (b) => (b % 2 === 0 ? 'grid2' : 'rail');

/** Gom phần còn lại (rem món) thành khối cuối không lẻ. */
function tailBlock(type, items, prev) {
  const n = items.length;
  if (n === 4) return { type: 'grid1', items };
  if (n === 8) return { type: 'grid2', items };
  if (n === 2) return { type: SPECIAL_2.includes(type) ? type : 'big', items };
  if (n <= 3) return { type: 'row', items };
  if (prev?.type === 'rail') { prev.items.push(...items); return null; }
  return { type: 'rail', items };
}

/**
 * @param products danh sách sản phẩm (đúng thứ tự hiển thị)
 * @param withStrip có chèn dải 4 ảnh không (trang bộ sưu tập: không)
 * @returns [{ type, items }] — khối 'strip' có items = []
 */
export function buildBlocks(products, withStrip = true) {
  const blocks = [];
  let i = 0;
  let stripDone = !withStrip;
  for (let b = 0; i < products.length; b++) {
    const type = BLOCK_SEQUENCE[b] || fallbackType(b);
    if (type === 'strip') {
      if (!stripDone) { blocks.push({ type, items: [] }); stripDone = true; }
      continue;
    }
    const rem = products.length - i;
    const after = rem - SIZE[type];
    const prev = blocks.findLast((x) => x.type !== 'strip');
    if (after < 0 || (after > 0 && after < 4)) {
      // Không đủ cho khối / sẽ dư lẻ → gom hết phần còn lại vào khối cuối
      const tail = tailBlock(type, products.slice(i), blocks[blocks.length - 1]?.type === 'rail' ? prev : null);
      if (tail) blocks.push(tail);
      i = products.length;
      break;
    }
    blocks.push({ type, items: products.slice(i, i + SIZE[type]) });
    i += SIZE[type];
  }
  // Ít sản phẩm, chưa tới chỗ dải ảnh → để dải ảnh ở cuối
  if (!stripDone && products.length) blocks.push({ type: 'strip', items: [] });
  return blocks;
}

/**
 * DANH MỤC KHỐI khi admin tự xếp (Admin → Product Grid). Khớp backend ShopLayoutService.TYPES.
 *   products: [ít nhất, nhiều nhất] số sản phẩm · images: số ảnh admin TẢI LÊN (ảnh giới thiệu / quảng cáo, không lấy ảnh
 *   sản phẩm) · group: nhóm hiển thị trong trình xếp.
 */
export const BLOCK_TYPES = {
  grid1: { group: 'Sản phẩm', label: '1 hàng × 4 sản phẩm', products: [4, 4], images: 0 },
  grid2: { group: 'Sản phẩm', label: '2 hàng × 4 sản phẩm', products: [8, 8], images: 0 },
  grid3: { group: 'Sản phẩm', label: '1 hàng × 3 sản phẩm (thẻ to)', products: [3, 3], images: 0 },
  big: { group: 'Sản phẩm', label: '2 sản phẩm lớn', products: [2, 2], images: 0 },
  rail: { group: 'Sản phẩm', label: 'Dải kéo ngang', products: [5, 30], images: 0 },
  featureLeft: { group: 'Ảnh + sản phẩm', label: 'Ảnh ngang lớn trái + 2 sản phẩm', products: [2, 2], images: 1 },
  featureRight: { group: 'Ảnh + sản phẩm', label: '2 sản phẩm + ảnh ngang lớn phải', products: [2, 2], images: 1 },
  tallLeft: { group: 'Ảnh + sản phẩm', label: 'Ảnh dọc cao trái + 4 sản phẩm', products: [4, 4], images: 1 },
  tallRight: { group: 'Ảnh + sản phẩm', label: '4 sản phẩm + ảnh dọc cao phải', products: [4, 4], images: 1 },
  imageProduct: { group: 'Ảnh + sản phẩm', label: 'Ảnh nửa trang + 1 sản phẩm lớn', products: [1, 1], images: 1 },
  banner: { group: 'Ảnh giới thiệu / quảng cáo', label: 'Banner ngang (trong lề)', products: [0, 0], images: 1 },
  bannerFull: { group: 'Ảnh giới thiệu / quảng cáo', label: 'Banner tràn hết màn hình', products: [0, 0], images: 1 },
  duo: { group: 'Ảnh giới thiệu / quảng cáo', label: '2 ảnh cạnh nhau', products: [0, 0], images: 2 },
  trio: { group: 'Ảnh giới thiệu / quảng cáo', label: '3 ảnh cạnh nhau', products: [0, 0], images: 3 },
  strip: { group: 'Ảnh giới thiệu / quảng cáo', label: '4 ảnh sát nhau trên băng nền', products: [0, 0], images: 4 },
};

/** Tên khối hiển thị cho admin. */
export const BLOCK_LABELS = Object.fromEntries(Object.entries(BLOCK_TYPES).map(([k, v]) => [k, v.label]));

/** Ảnh hợp lệ: https (đã tải lên); link (nếu có) là đường dẫn trong web "/…" hoặc https. */
export const validImage = (im) => Boolean(im?.url && /^https:\/\//.test(im.url))
  && (!im.link || /^(\/(?!\/)|https:\/\/)/.test(im.link));

/**
 * Bố cục admin tự xếp → các khối hiển thị.
 * - Khối giữ đúng sản phẩm + ảnh admin chọn. Sản phẩm không còn bán (ẩn / xóa) làm khối thiếu → khối không hiện, các món
 *   còn lại của nó về phần tự động phía dưới (không để lẻ). Khối ảnh thiếu ảnh hợp lệ → không hiện.
 * - Sản phẩm admin CHƯA xếp (vd hàng mới) hiện tiếp phía dưới theo bố cục tự động không lẻ ({@link buildBlocks});
 *   chỉ còn 1–3 món thì gom vào dải kéo ngang cuối cùng (nếu có) thay vì để 1 hàng lẻ.
 * @param layout { blocks: [{ type, productIds, images: [{ url, link, caption }] }] } từ API
 * @param products danh sách sản phẩm đang bán (đúng thứ tự mặc định)
 */
export function resolveLayout(layout, products, withStrip = true) {
  const byId = new Map(products.map((p) => [p._id, p]));
  const placed = new Set();
  const blocks = [];
  let hasStrip = false;
  for (const b of layout?.blocks || []) {
    const def = BLOCK_TYPES[b.type];
    if (!def) continue;
    const images = (b.images || []).filter(validImage);
    if (images.length < def.images) continue;
    const items = (b.productIds || []).map((id) => byId.get(id)).filter((p) => p && !placed.has(p._id));
    if (items.length < def.products[0] || items.length > def.products[1]) continue;
    items.forEach((p) => placed.add(p._id));
    if (b.type === 'strip') hasStrip = true;
    blocks.push({ type: b.type, items, images: images.slice(0, def.images) });
  }
  const rest = products.filter((p) => !placed.has(p._id));
  // Chỉ còn 1–3 món chưa xếp (không đủ 1 hàng) → gom vào dải kéo ngang cuối cùng admin đã đặt, để không có hàng lẻ
  const lastRail = blocks.findLast((x) => x.type === 'rail');
  if (rest.length > 0 && rest.length < 4 && lastRail && lastRail.items.length + rest.length <= 30) {
    lastRail.items.push(...rest);
    rest.length = 0;
  }
  const tail = buildBlocks(rest, withStrip && !hasStrip);
  // Nối dải kéo ngang liền nhau (cuối phần admin xếp + đầu phần tự động) thành 1 dải
  if (tail[0]?.type === 'rail' && blocks.at(-1)?.type === 'rail') blocks.at(-1).items.push(...tail.shift().items);
  return [...blocks, ...tail];
}

/** Khối trống đúng kích thước của 1 loại (ô sản phẩm '' và ô ảnh chưa tải). */
export function emptyBlock(type, productIds = []) {
  const def = BLOCK_TYPES[type];
  // Dải kéo ngang: đúng số món đã điền (≥ 5), khối mới trống thì 8 ô
  const n = type === 'rail' ? (productIds.length >= 5 ? Math.min(30, productIds.length) : 8) : def.products[1];
  return {
    type,
    productIds: [...productIds, ...Array(n).fill('')].slice(0, n),
    images: Array.from({ length: def.images }, () => ({ url: '', link: '', caption: '' })),
  };
}

/** Bố cục tự động hiện tại → bản nháp admin chỉnh được. Ô ảnh lớn / dải ảnh để trống (admin tải ảnh lên). */
export function layoutFromAuto(products) {
  return buildBlocks(products)
    .filter((b) => BLOCK_TYPES[b.type])
    .map((b) => emptyBlock(b.type, b.items.map((p) => p._id)))
    .filter((b) => {
      const [min, max] = BLOCK_TYPES[b.type].products;
      const n = b.productIds.filter(Boolean).length;
      return n >= min && n <= max;
    });
}

/**
 * MẪU TRANG dựng sẵn: chuỗi khối; sản phẩm được điền lần lượt theo thứ tự hiện tại, ảnh để trống cho admin tải lên.
 * Không đủ sản phẩm cho 1 khối → bỏ khối đó; sản phẩm còn lại tự hiện cuối trang.
 */
export const PAGE_PRESETS = [
  { id: 'magazine', label: 'Tạp chí', note: 'Banner tràn màn hình, xen ảnh lớn và lưới sản phẩm',
    blocks: ['bannerFull', 'grid2', 'featureLeft', 'grid1', 'tallRight', 'strip', 'grid2', 'featureRight', 'rail'] },
  { id: 'lookbook', label: 'Lookbook', note: 'Nhiều ảnh giới thiệu, sản phẩm thẻ to',
    blocks: ['duo', 'big', 'grid3', 'imageProduct', 'trio', 'tallLeft', 'grid2', 'rail'] },
  { id: 'clean', label: 'Lưới gọn', note: 'Ít ảnh, tập trung sản phẩm',
    blocks: ['banner', 'grid2', 'grid2', 'rail', 'grid1'] },
  { id: 'campaign', label: 'Chiến dịch', note: 'Mở đầu bằng 2 ảnh lớn, nhiều dải kéo ngang',
    blocks: ['duo', 'rail', 'imageProduct', 'grid1', 'bannerFull', 'rail', 'grid3', 'strip', 'grid2'] },
];

export function layoutFromPreset(preset, products) {
  const ids = products.map((p) => p._id);
  let i = 0;
  const out = [];
  for (const type of preset.blocks) {
    const def = BLOCK_TYPES[type];
    const need = type === 'rail' ? Math.min(8, ids.length - i) : def.products[1];
    if (type === 'rail' && need < def.products[0]) continue;
    if (i + need > ids.length) continue;
    out.push(emptyBlock(type, ids.slice(i, i + need)));
    i += need;
  }
  return out;
}
