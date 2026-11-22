import { describe, it, expect } from 'vitest';
import { buildBlocks, BLOCK_SEQUENCE } from '@/utils/shopLayout';

const list = (n) => Array.from({ length: n }, (_, i) => ({ _id: `p${i}` }));
const shape = (blocks) => blocks.map((b) => `${b.type}:${b.items.length}`);

/** Khối có bị "lẻ" không: hàng thiếu ô / món đứng 1 mình. */
const isOdd = (b, total) => {
  const n = b.items.length;
  switch (b.type) {
    case 'grid1': return n !== 4;
    case 'grid2': return n !== 8;
    case 'featureLeft': case 'featureRight': case 'big': return n !== 2;
    case 'rail': return n < 5;
    case 'row': return total > 3; // chỉ được dùng khi cả danh sách ≤ 3 món
    default: return false;
  }
};

describe('Bố cục trang Shop (khối, không lặp, không lẻ)', () => {
  it('mở đầu 2 hàng sản phẩm; có ô lớn, 1 hàng, 2 lớn, dải ảnh, dải kéo ngang', () => {
    expect(shape(buildBlocks(list(32)))).toEqual([
      'grid2:8', 'featureLeft:2', 'grid1:4', 'big:2', 'strip:0', 'grid2:8', 'rail:8',
    ]);
  });

  it('chuỗi khối không lặp: không 2 khối giống nhau liền nhau, không đoạn 3 khối nào xuất hiện 2 lần', () => {
    for (let k = 1; k < BLOCK_SEQUENCE.length; k++) expect(BLOCK_SEQUENCE[k]).not.toBe(BLOCK_SEQUENCE[k - 1]);
    const windows = BLOCK_SEQUENCE.slice(0, -2).map((_, k) => BLOCK_SEQUENCE.slice(k, k + 3).join('|'));
    expect(new Set(windows).size).toBe(windows.length);
  });

  it('KHÔNG LẺ với mọi số lượng 1–120 sản phẩm; mọi món đúng 1 lần, đúng thứ tự; dải ảnh đúng 1 lần', () => {
    for (let n = 1; n <= 120; n++) {
      const items = list(n);
      const blocks = buildBlocks(items);
      expect(blocks.flatMap((b) => b.items), `n=${n}`).toEqual(items);
      const odd = blocks.filter((b) => isOdd(b, n)).map((b) => `${b.type}:${b.items.length}`);
      expect(odd, `n=${n}: ${shape(blocks).join(' ')}`).toEqual([]);
      expect(blocks.filter((b) => b.type === 'strip')).toHaveLength(1);
    }
  });

  it('37 món (hiện tại): món dư cuối được gom vào dải kéo ngang, không món nào đứng 1 mình', () => {
    const s = shape(buildBlocks(list(37)));
    expect(s.at(-1)).toMatch(/^rail:/);
    expect(s).not.toContain('grid2:1');
  });

  it('trang bộ sưu tập không có dải ảnh; danh sách rỗng → không khối nào', () => {
    expect(buildBlocks(list(9), false).some((b) => b.type === 'strip')).toBe(false);
    expect(buildBlocks([])).toEqual([]);
  });
});

import { resolveLayout, layoutFromAuto, layoutFromPreset, PAGE_PRESETS, BLOCK_TYPES, validImage } from '@/utils/shopLayout';

const im = (n) => Array.from({ length: n }, (_, i) => ({ url: `https://res.cloudinary.com/x/${i}.jpg`, link: '/collections/a', caption: '' }));

describe('Bố cục admin tự xếp', () => {
  const items = list(20);
  const ids = (from, to) => items.slice(from, to).map((p) => p._id);

  it('giữ đúng khối + sản phẩm + ảnh admin chọn (không theo Vị trí); món chưa xếp hiện tiếp bên dưới, không lẻ', () => {
    const layout = { blocks: [
      { type: 'bannerFull', productIds: [], images: im(1) },
      { type: 'big', productIds: ['p9', 'p3'], images: [] },
      { type: 'strip', productIds: [], images: im(4) },
      { type: 'tallLeft', productIds: ['p0', 'p1', 'p2', 'p4'], images: im(1) },
    ] };
    const blocks = resolveLayout(layout, items);
    expect(blocks[0]).toEqual({ type: 'bannerFull', items: [], images: im(1) });
    expect(blocks[1].items).toEqual([items[9], items[3]]);
    expect(blocks[2].type).toBe('strip');
    expect(blocks[3].items.map((p) => p._id)).toEqual(['p0', 'p1', 'p2', 'p4']);
    expect(blocks[3].images).toHaveLength(1);
    // mọi món đúng 1 lần; dải ảnh 1 lần (đã có dải admin đặt → phần tự động không thêm)
    expect(blocks.flatMap((b) => b.items).map((p) => p._id).sort()).toEqual(items.map((p) => p._id).sort());
    expect(blocks.filter((b) => b.type === 'strip')).toHaveLength(1);
    const tail = blocks.slice(4);
    expect(tail.every((b) => !(b.type === 'grid1' && b.items.length !== 4) && !(b.type === 'grid2' && b.items.length !== 8))).toBe(true);
  });

  it('khối thiếu: sản phẩm đã ẩn / xóa, hoặc khối ảnh thiếu ảnh / link lạ → khối không hiện, không mất sản phẩm', () => {
    const layout = { blocks: [
      { type: 'big', productIds: ['p0', 'khong-con'], images: [] },
      { type: 'featureLeft', productIds: ['p5', 'p6'], images: [] },
      { type: 'banner', productIds: [], images: [{ url: 'https://x/a.jpg', link: 'javascript:alert(1)' }] },
      { type: 'grid1', productIds: ids(1, 5), images: [] },
    ] };
    const blocks = resolveLayout(layout, items);
    expect(blocks[0].type).toBe('grid1');
    expect(blocks.some((b) => b.type === 'banner')).toBe(false);
    expect(blocks.flatMap((b) => b.items)).toHaveLength(20);
  });

  it('link ảnh hợp lệ: trang trong web "/…" hoặc https; chặn "//", javascript:, http', () => {
    expect(validImage({ url: 'https://a/b.jpg' })).toBe(true);
    expect(validImage({ url: 'https://a/b.jpg', link: '/collections/x' })).toBe(true);
    expect(validImage({ url: 'https://a/b.jpg', link: 'https://shopee.vn/x' })).toBe(true);
    expect(validImage({ url: 'https://a/b.jpg', link: '//evil.com' })).toBe(false);
    expect(validImage({ url: 'https://a/b.jpg', link: 'javascript:alert(1)' })).toBe(false);
    expect(validImage({ url: 'http://a/b.jpg' })).toBe(false);
  });

  it('chưa xếp gì → như bố cục tự động; bản nháp từ bố cục tự động giữ đủ sản phẩm', () => {
    expect(resolveLayout(null, items)).toEqual(buildBlocks(items));
    const draft = layoutFromAuto(items);
    expect(draft.flatMap((b) => b.productIds)).toEqual(items.map((p) => p._id));
  });

  it('mẫu trang: đúng kiểu khối, sản phẩm điền lần lượt không trùng, đủ ô ảnh để tải lên', () => {
    for (const pr of PAGE_PRESETS) {
      const draft = layoutFromPreset(pr, list(37));
      const allIds = draft.flatMap((b) => b.productIds);
      expect(new Set(allIds).size, pr.id).toBe(allIds.length);
      expect(allIds.every(Boolean), pr.id).toBe(true);
      for (const b of draft) {
        const def = BLOCK_TYPES[b.type];
        expect(b.images, `${pr.id}/${b.type}`).toHaveLength(def.images);
        expect(b.productIds.length >= def.products[0] && b.productIds.length <= def.products[1], `${pr.id}/${b.type}`).toBe(true);
      }
    }
    // ít sản phẩm: bỏ khối không đủ món, không lỗi
    expect(layoutFromPreset(PAGE_PRESETS[0], list(3)).every((b) => b.productIds.length <= 3)).toBe(true);
  });

  it('còn 1–3 món chưa xếp → gom vào dải kéo ngang cuối cùng, không để 1 hàng lẻ', () => {
    const layout = { blocks: [
      { type: 'grid2', productIds: ids(0, 8), images: [] },
      { type: 'rail', productIds: ids(8, 13), images: [] },
      { type: 'grid1', productIds: ids(13, 17), images: [] },
    ] };
    const blocks = resolveLayout(layout, items, false);
    expect(blocks.map((b) => `${b.type}:${b.items.length}`)).toEqual(['grid2:8', 'rail:8', 'grid1:4']);
    expect(blocks.flatMap((b) => b.items)).toHaveLength(20);
  });
});

