import { describe, it, expect, vi } from 'vitest';

vi.mock('@/api/pageLayoutApi', () => ({ getPageLayoutAPI: vi.fn() }));

const { BLOCK_TYPES, PAGES, PRESETS, emptyBlock, blockError, toPayload, visibleBlocks } = await import('@/lib/pageBlocks');

/** Bố cục mặc định dùng ô ảnh (slot) → giả lập đã đổi thành link ảnh thật như trình xếp làm. */
const resolved = (b) => ({
  ...emptyBlock(b.type), ...b,
  notes: b.notes || [], items: b.items || [],
  media: (b.media || []).map((m) => ({ url: `https://res.cloudinary.com/x/${m.slot}.jpg`, caption: m.caption || '' })),
});

describe('bố cục mặc định', () => {
  it('mọi khối mặc định của The New / Trang chủ hợp lệ', () => {
    for (const page of ['the-new', 'home']) {
      for (const b of PAGES[page].defaults) expect(blockError(resolved(b)), `${page} ${b.type}`).toBeNull();
    }
  });

  it('mẫu dựng sẵn chỉ dùng kiểu khối có thật; chỉ The New + Trang chủ có bố cục xếp', () => {
    for (const pr of PRESETS) pr.types.forEach((t) => expect(BLOCK_TYPES[t], t).toBeTruthy());
    expect(Object.keys(PAGES).sort()).toEqual(['home', 'the-new']);
  });
});

describe('kiểm tra khối (khớp server)', () => {
  const https = (n) => Array.from({ length: n }, (_, i) => ({ url: `https://x/${i}.jpg`, caption: '' }));

  it('khối mới đủ số ô ảnh tối thiểu, ô trống thì báo chưa tải', () => {
    for (const type of Object.keys(BLOCK_TYPES)) {
      const b = emptyBlock(type);
      const [min, max, step] = BLOCK_TYPES[type].media;
      expect(b.media.length).toBeGreaterThanOrEqual(min);
      expect(b.media.length).toBeLessThanOrEqual(max);
      if (b.media.length) expect(b.media.length % step).toBe(0);
      // ô sản phẩm (slots) được để trống: ngoài trang tự lấy sản phẩm nổi bật
      const expected = b.media.length && !BLOCK_TYPES[type].slots ? `Còn ${b.media.length} ảnh chưa tải lên` : null;
      expect(blockError(b), type).toBe(expected);
    }
  });

  it('4 sản phẩm 2×2: đủ 4 ô, mỗi ô chọn sản phẩm / tải ảnh / để trống; gửi server kèm mã sản phẩm, luôn 4 món', () => {
    const b = emptyBlock('productsGrid');
    expect(b.media).toHaveLength(4);
    b.media[0] = { url: '', caption: '', product: 'p1' };
    b.media[1] = { url: 'https://x/rieng.jpg', caption: 'Ảnh riêng', product: '' };
    expect(blockError(b)).toBeNull();
    expect(blockError({ ...b, media: [{ url: 'http://x/a.jpg', caption: '', product: '' }, ...b.media.slice(1)] })).toMatch(/https/);
    const p = toPayload({ ...b, count: 12 });
    expect(p.count).toBe(4);
    expect(p.media.map((m) => m.product)).toEqual(['p1', '', '', '']);
    expect(toPayload({ ...emptyBlock('grid2'), media: https(2) }).media[0]).not.toHaveProperty('product');
  });

  it('sai số ảnh, ảnh không https, chữ quá dài, số sản phẩm ngoài khoảng → lỗi', () => {
    expect(blockError({ ...emptyBlock('grid2'), media: https(5) })).toMatch(/bội số của 2/);
    expect(blockError({ ...emptyBlock('pair'), media: https(3) })).toMatch(/Cần 2 ảnh/);
    expect(blockError({ ...emptyBlock('banner'), media: [{ url: 'http://x/a.jpg', caption: '' }] })).toMatch(/https/);
    expect(blockError({ ...emptyBlock('banner'), media: https(1), title: 'x'.repeat(121) })).toMatch(/120/);
    expect(blockError({ ...emptyBlock('text'), notes: Array(11).fill('a') })).toMatch(/dòng mô tả/);
    expect(blockError({ ...emptyBlock('products'), count: 2 })).toMatch(/sản phẩm/);
    expect(blockError({ ...emptyBlock('grid3'), media: https(6) })).toBeNull();
  });

  it('dữ liệu gửi server: bỏ dòng trống, chỉ khối sản phẩm có count', () => {
    const p = toPayload({ ...emptyBlock('grid2'), media: https(2), notes: ['a', ' ', ''], items: [' b '], key: 'k1' });
    expect(p.notes).toEqual(['a']);
    expect(p.items).toEqual(['b']);
    expect(p).not.toHaveProperty('key');
    expect(p).not.toHaveProperty('count');
    expect(toPayload({ ...emptyBlock('products'), count: '8' }).count).toBe(8);
  });

  it('khối ẩn / kiểu lạ không hiện ra ngoài trang', () => {
    const list = [{ type: 'hero' }, { type: 'banner', hidden: true }, { type: 'khongco' }];
    expect(visibleBlocks(list).map((b) => b.type)).toEqual(['hero']);
  });
});
