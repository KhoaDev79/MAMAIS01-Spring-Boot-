"use client";
/* eslint-disable @next/next/no-img-element -- ảnh xem trước nhỏ trong trang quản trị */
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowUp, ArrowDown, Trash2, Plus, X, ExternalLink, Shapes } from 'lucide-react';
import Spinner from '@/components/ui/Spinner';
import Modal from '@/components/ui/Modal';
import ImageUploader from '@/components/admin/components/ImageUploader';
import SiteImageCard from '@/components/admin/components/SiteImageCard';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getProductsAPI } from '@/api/productApi';
import { getShopLayoutAPI, saveShopLayoutAPI, clearShopLayoutAPI } from '@/api/shopLayoutApi';
import { getSiteImagesAPI } from '@/api/uploadApi';
import { useSiteImages, siteImageSlot } from '@/lib/siteImages';
import { formatVND, formatDate } from '@/utils/formatCurrency';
import { BLOCK_TYPES, PAGE_PRESETS, emptyBlock, layoutFromAuto, layoutFromPreset, validImage } from '@/utils/shopLayout';

/**
 * Admin → Product Grid → "Bố cục trang Shop": admin tự quyết khối nào, sản phẩm nào, ảnh nào nằm ở đâu.
 * - 15 kiểu khối (sản phẩm / ảnh + sản phẩm / ảnh giới thiệu - quảng cáo) — chọn qua bảng có sơ đồ minh họa.
 * - Ảnh giới thiệu / quảng cáo do admin TẢI LÊN (kèm link + chú thích tùy chọn), không lấy ảnh sản phẩm.
 * - Mẫu trang dựng sẵn để đổi cả trang nhanh. Sản phẩm chưa xếp tự hiện cuối trang Shop (không lẻ).
 */
const GROUPS = ['Sản phẩm', 'Ảnh + sản phẩm', 'Ảnh giới thiệu / quảng cáo'];
const LOOK_KEYS = ['shop.look1', 'shop.look2', 'shop.look3', 'shop.look4'];
const MAX_CAPTION = 80;

const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const soldOut = (p) => !(p.variants || []).some((v) => (Number(v.stock) || 0) > 0);
let seq = 0;
const newKey = () => `b${Date.now()}-${seq++}`;
const withKey = (b) => ({ ...b, key: newKey() });

/** Lỗi của 1 khối (null = hợp lệ). Khớp kiểm tra ở server (ShopLayoutService). */
function blockError(b) {
  const def = BLOCK_TYPES[b.type];
  const emptyProducts = b.productIds.filter((id) => !id).length;
  if (emptyProducts) return `Còn ${emptyProducts} ô chưa chọn sản phẩm`;
  const [min, max] = def.products;
  if (b.productIds.length < min || b.productIds.length > max) return `Cần ${min === max ? min : `${min}–${max}`} sản phẩm`;
  const noImage = b.images.filter((im) => !im.url).length;
  if (noImage) return `Còn ${noImage} ảnh chưa tải lên`;
  if (b.images.some((im) => !validImage(im))) return 'Link ảnh phải bắt đầu bằng / (trang trong web) hoặc https://';
  if (b.images.some((im) => (im.caption || '').length > MAX_CAPTION)) return `Chú thích tối đa ${MAX_CAPTION} ký tự`;
  return null;
}

export default function ShopLayoutEditor() {
  const load = useCallback(async () => {
    const [{ data: p }, { data: l }] = await Promise.all([getProductsAPI({ limit: 100 }), getShopLayoutAPI()]);
    return { products: p.products || [], layout: l.layout || null };
  }, []);
  const { data, isLoading, error, reload } = useAsyncData(load);

  if (isLoading && !data) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  if (error && !data) return <p className="py-20 text-center text-sm text-red-500">Không tải được dữ liệu bố cục.</p>;
  // key: tải lại (sau khi lưu / bỏ) → khởi tạo lại trình xếp từ dữ liệu mới
  return (
    <div className="space-y-10">
      <ShopBanner />
      <Editor key={data.layout?.updatedAt || 'auto'} products={data.products} layout={data.layout} onSaved={reload} />
    </div>
  );
}

/** Banner đầu trang Shop (lưu ngay khi đổi, không cần "Lưu bố cục"). Ảnh lưu ở kho ảnh vị trí website (shop.banner). */
function ShopBanner() {
  const slot = siteImageSlot('shop.banner');
  const load = useCallback(() => getSiteImagesAPI().then(({ data }) => data.images?.['shop.banner'] || null), []);
  const { data: custom, setData } = useAsyncData(load);
  return (
    <section>
      <p className="text-xs uppercase tracking-normal font-medium text-[#111] mb-1">Banner đầu trang Shop</p>
      <p className="text-xs text-[#6B6B6B] mb-3">Ảnh lớn trên cùng trang Shop. Đổi ảnh là lưu ngay, không cần bấm &quot;Lưu bố cục&quot;.</p>
      <div className="max-w-md"><SiteImageCard slot={slot} custom={custom} onChange={setData} previewClass="aspect-[16/9]" /></div>
    </section>
  );
}

function Editor({ products, layout, onSaved }) {
  const img = useSiteImages();
  const byId = useMemo(() => new Map(products.map((p) => [p._id, p])), [products]);
  const [blocks, setBlocks] = useState(() => (layout?.blocks || []).filter((b) => BLOCK_TYPES[b.type]).map((b) => withKey({
    type: b.type,
    // sản phẩm không còn bán (ẩn / xóa) → ô trống để admin chọn lại
    productIds: b.productIds.map((id) => (byId.has(id) ? id : '')),
    images: Array.from({ length: BLOCK_TYPES[b.type].images }, (_, i) => ({ url: '', link: '', caption: '', ...(b.images?.[i] || {}) }))
      .map((im) => ({ url: im.url || '', link: im.link || '', caption: im.caption || '' })),
  })));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(null); // { block, slot } — chọn sản phẩm
  const [gallery, setGallery] = useState(null); // { mode: 'add' } | { mode: 'change', block } — chọn kiểu khối

  const update = (fn) => {
    setBlocks((bs) => fn(bs.map((b) => ({ ...b, productIds: [...b.productIds], images: b.images.map((im) => ({ ...im })) }))));
    setDirty(true);
  };

  /** sản phẩm → vị trí đang xếp { block, slot } */
  const placement = useMemo(() => {
    const m = new Map();
    blocks.forEach((b, bi) => b.productIds.forEach((id, si) => { if (id) m.set(id, { block: bi, slot: si }); }));
    return m;
  }, [blocks]);
  const unplaced = products.filter((p) => !placement.has(p._id));
  const errors = blocks.map(blockError);
  const valid = blocks.length > 0 && errors.every((e) => !e);

  /** Dải 4 ảnh mới: điền sẵn 4 ảnh mặc định (đổi được). */
  const prefill = (b) => (b.type === 'strip' ? { ...b, images: b.images.map((im, i) => (im.url ? im : { ...im, url: img(LOOK_KEYS[i]) || '' })) } : b);

  const pickType = (type) => {
    if (gallery?.mode === 'change') {
      const bi = gallery.block;
      update((bs) => {
        const old = bs[bi];
        const def = BLOCK_TYPES[type];
        const kept = old.productIds.filter(Boolean);
        const n = type === 'rail' ? Math.min(30, Math.max(5, kept.length)) : def.products[1];
        const images = Array.from({ length: def.images }, (_, i) => old.images[i] || { url: '', link: '', caption: '' });
        bs[bi] = prefill({ ...old, type, productIds: [...kept, ...Array(n).fill('')].slice(0, n), images });
        return bs;
      });
    } else {
      update((bs) => [...bs, withKey(prefill(emptyBlock(type)))]);
    }
    setGallery(null);
  };
  const move = (bi, d) => update((bs) => { const [b] = bs.splice(bi, 1); bs.splice(bi + d, 0, b); return bs; });
  const remove = (bi) => update((bs) => bs.filter((_, i) => i !== bi));
  const clearSlot = (bi, si) => update((bs) => { bs[bi].productIds[si] = ''; return bs; });
  const addRailSlot = (bi) => update((bs) => { if (bs[bi].productIds.length < 30) bs[bi].productIds.push(''); return bs; });
  const removeRailSlot = (bi, si) => update((bs) => { if (bs[bi].productIds.length > 5) bs[bi].productIds.splice(si, 1); return bs; });
  const setImage = (bi, ii, patch) => update((bs) => { bs[bi].images[ii] = { ...bs[bi].images[ii], ...patch }; return bs; });

  /** Chọn sản phẩm cho ô; sản phẩm đang ở ô khác → chuyển sang ô này (1 sản phẩm chỉ xếp 1 lần). */
  const choose = (productId) => {
    const { block: bi, slot: si } = picker;
    const from = placement.get(productId);
    update((bs) => {
      if (from) bs[from.block].productIds[from.slot] = '';
      bs[bi].productIds[si] = productId;
      return bs;
    });
    if (from && !(from.block === bi && from.slot === si)) toast(`Đã chuyển sản phẩm từ khối #${from.block + 1}`);
    setPicker(null);
  };

  const replaceAll = (next, what) => {
    if (blocks.length && !window.confirm(`Thay toàn bộ bố cục đang xếp bằng ${what}? (Chưa lưu thì vẫn bấm "Về tự động" / tải lại trang để bỏ.)`)) return;
    update(() => next.map((b) => withKey(prefill(b))));
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveShopLayoutAPI(blocks.map((b) => ({ type: b.type, productIds: b.productIds, images: b.images })));
      toast.success('Đã lưu bố cục trang Shop');
      setDirty(false);
      onSaved();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Lưu bố cục thất bại');
    } finally {
      setSaving(false);
    }
  };

  const backToAuto = async () => {
    if (!window.confirm('Bỏ bố cục tự xếp? Trang Shop sẽ quay về bố cục tự động theo Vị trí.')) return;
    try {
      await clearShopLayoutAPI();
      toast.success('Trang Shop đã về bố cục tự động');
      onSaved();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Thao tác thất bại');
    }
  };

  const btn = 'inline-flex items-center gap-2 text-xs uppercase tracking-normal font-medium px-4 py-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="space-y-8">
      {/* Trạng thái + thao tác chính */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-[#111]">
            {layout ? <>Đang dùng <strong>bố cục tự xếp</strong> · lưu lúc {formatDate(layout.updatedAt)}</> : <>Đang dùng <strong>bố cục tự động</strong> (theo Vị trí)</>}
            {dirty && <span className="ml-2 text-[#92400E]">· có thay đổi chưa lưu</span>}
          </p>
          <p className="text-xs text-[#6B6B6B] max-w-2xl">
            Bố cục này hiện khi khách xem trang Shop mặc định. Khi khách lọc, tìm kiếm hoặc sắp xếp theo giá / mới nhất, trang tự xếp
            để đúng kết quả. Sản phẩm chưa xếp tự hiện ở cuối trang (không để lẻ).
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link href="/shop" target="_blank" className={`${btn} text-[#111] border border-[#E5E5E5] hover:border-[#111]`}><ExternalLink size={14} /> Xem trang Shop</Link>
          {layout && <button type="button" onClick={backToAuto} className={`${btn} text-[#B91C1C] border border-[#FCA5A5] hover:bg-[#FEF2F2]`}>Về tự động</button>}
          <button type="button" onClick={save} disabled={!valid || !dirty || saving} className={`${btn} text-white bg-black hover:bg-black/80`}>
            {saving ? 'Đang lưu…' : 'Lưu bố cục'}
          </button>
        </div>
      </div>

      {/* Mẫu trang dựng sẵn */}
      <section>
        <p className="text-xs uppercase tracking-normal font-medium text-[#111] mb-3">Mẫu trang dựng sẵn</p>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {PAGE_PRESETS.map((pr) => (
            <button key={pr.id} type="button" onClick={() => replaceAll(layoutFromPreset(pr, products), `mẫu "${pr.label}"`)}
              className="text-left border border-[#E5E5E5] p-3 hover:border-[#111] transition-colors">
              <div className="space-y-1 mb-2">{pr.blocks.slice(0, 5).map((t, i) => <Diagram key={i} type={t} small />)}</div>
              <p className="text-xs font-medium text-[#111]">{pr.label}</p>
              <p className="text-[11px] text-[#6B6B6B] leading-snug">{pr.note}</p>
            </button>
          ))}
          <button type="button" onClick={() => replaceAll(layoutFromAuto(products), 'bố cục tự động hiện tại')}
            className="text-left border border-dashed border-[#D4D4D4] p-3 hover:border-[#111] transition-colors">
            <p className="text-xs font-medium text-[#111]">Từ bố cục tự động</p>
            <p className="text-[11px] text-[#6B6B6B] leading-snug">Giống trang Shop hiện tại (theo Vị trí), rồi chỉnh tiếp</p>
          </button>
        </div>
        <p className="mt-2 text-[11px] text-[#6B6B6B]">Mẫu điền sẵn sản phẩm theo thứ tự hiện tại; ô ảnh để trống cho bạn tải ảnh lên.</p>
      </section>

      {blocks.length === 0 && (
        <div className="border border-dashed border-[#D4D4D4] p-10 text-center space-y-2">
          <p className="text-sm text-[#111]">Chưa có khối nào.</p>
          <p className="text-xs text-[#6B6B6B]">Chọn 1 mẫu trang ở trên, hoặc bấm <strong>Thêm khối</strong> bên dưới.</p>
        </div>
      )}

      {/* Các khối */}
      <ol className="space-y-4">
        {blocks.map((b, bi) => {
          const def = BLOCK_TYPES[b.type];
          return (
            <li key={b.key} className={`border p-4 ${errors[bi] ? 'border-[#FCA5A5]' : 'border-[#E5E5E5]'}`}>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <span className="text-xs font-semibold text-[#111]">#{bi + 1}</span>
                <div className="w-20"><Diagram type={b.type} small /></div>
                <span className="text-xs text-[#111]">{def.label}</span>
                <button type="button" onClick={() => setGallery({ mode: 'change', block: bi })}
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-1 border border-[#E5E5E5] hover:border-[#111]"><Shapes size={12} /> Đổi kiểu</button>
                {b.type === 'rail' && <span className="text-[11px] text-[#6B6B6B]">{b.productIds.length} ô (5–30)</span>}
                {errors[bi] && <span className="text-[11px] text-[#B91C1C]">{errors[bi]}</span>}
                <div className="ml-auto flex items-center gap-1">
                  <button type="button" onClick={() => move(bi, -1)} disabled={bi === 0} aria-label="Lên trên" className="p-1.5 hover:bg-[#F5F5F5] disabled:opacity-30"><ArrowUp size={15} /></button>
                  <button type="button" onClick={() => move(bi, 1)} disabled={bi === blocks.length - 1} aria-label="Xuống dưới" className="p-1.5 hover:bg-[#F5F5F5] disabled:opacity-30"><ArrowDown size={15} /></button>
                  <button type="button" onClick={() => remove(bi)} aria-label="Xóa khối" className="p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2]"><Trash2 size={15} /></button>
                </div>
              </div>

              {b.images.length > 0 && (
                <div className={`grid gap-4 mb-4 ${b.images.length > 1 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
                  {b.images.map((im, ii) => (
                    <ImageSlot key={ii} index={ii} total={b.images.length} image={im} onChange={(patch) => setImage(bi, ii, patch)} />
                  ))}
                </div>
              )}

              {b.productIds.length > 0 && (
                <ProductSlots block={b} bi={bi} byId={byId}
                  onPick={(si) => setPicker({ block: bi, slot: si })} onClear={(si) => clearSlot(bi, si)}
                  onAddRail={() => addRailSlot(bi)} onRemoveRail={(si) => removeRailSlot(bi, si)} />
              )}
            </li>
          );
        })}
      </ol>

      <button type="button" onClick={() => setGallery({ mode: 'add' })} className={`${btn} text-[#111] border border-[#111] hover:bg-[#F5F5F5]`}>
        <Plus size={14} /> Thêm khối
      </button>

      {/* Chưa xếp */}
      <div className="border-t border-[#E5E5E5] pt-4">
        <p className="text-xs text-[#111] mb-2">Chưa xếp ({unplaced.length}) — tự hiện ở cuối trang Shop</p>
        {unplaced.length > 0 && unplaced.length < 4 && !blocks.some((b) => b.type === 'rail') && (
          <p className="text-[11px] text-[#92400E] bg-[#FEF6E7] px-3 py-2 mb-2">
            Còn {unplaced.length} sản phẩm chưa xếp — không đủ 1 hàng nên sẽ thành hàng lẻ ở cuối trang. Hãy xếp chúng vào khối,
            hoặc thêm 1 dải kéo ngang (món lẻ sẽ tự gom vào đó).
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {unplaced.map((p) => (
            <div key={p._id} title={p.name} className="w-14">
              <div className="aspect-[4/5] bg-[#F5F5F5] overflow-hidden"><img src={p.images?.[0]} alt="" className="w-full h-full object-cover" /></div>
            </div>
          ))}
        </div>
      </div>

      <BlockGallery open={Boolean(gallery)} current={gallery?.mode === 'change' ? blocks[gallery.block]?.type : null}
        onClose={() => setGallery(null)} onPick={pickType} />
      <ProductPicker open={Boolean(picker)} onClose={() => setPicker(null)} products={products} placement={placement}
        current={picker ? blocks[picker.block]?.productIds[picker.slot] : null} onChoose={choose} />
    </div>
  );
}

/* ───────────── sơ đồ minh họa kiểu khối ───────────── */

/** Ô sơ đồ: I = ảnh tải lên (đậm), P = sản phẩm (nhạt). c / r = số cột / hàng chiếm (lưới 4 cột). */
const SHAPES = {
  grid1: { cols: 4, cells: 'PPPP' },
  grid2: { cols: 4, cells: 'PPPPPPPP' },
  grid3: { cols: 3, cells: 'PPP' },
  big: { cols: 2, cells: 'PP' },
  rail: { cols: 5, cells: 'PPPPP', rail: true },
  featureLeft: { cols: 4, cells: [['I', 2], 'P', 'P'] },
  featureRight: { cols: 4, cells: ['P', 'P', ['I', 2]] },
  tallLeft: { cols: 4, cells: [['I', 2, 2], 'P', 'P', 'P', 'P'] },
  tallRight: { cols: 4, cells: ['P', 'P', ['I', 2, 2, 3], 'P', 'P'] },
  imageProduct: { cols: 2, cells: 'IP' },
  banner: { cols: 1, cells: 'I', wide: true },
  bannerFull: { cols: 1, cells: 'I', wide: true, bleed: true },
  duo: { cols: 2, cells: 'II' },
  trio: { cols: 3, cells: 'III' },
  strip: { cols: 4, cells: 'IIII', gapless: true, band: true },
};

function Diagram({ type, small = false }) {
  const s = SHAPES[type];
  const cells = typeof s.cells === 'string' ? [...s.cells] : s.cells;
  const h = small ? 'h-2' : 'h-4';
  return (
    <div className={`${s.band ? 'bg-[#E5E5E5] py-0.5' : ''} ${s.bleed ? '' : small ? 'px-0' : 'px-1'}`}>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${s.cols}, minmax(0, 1fr))`, gap: s.gapless ? 0 : (small ? 2 : 3) }}>
        {cells.map((c, i) => {
          const [k, cs = 1, rs = 1, start] = Array.isArray(c) ? c : [c];
          return (
            <div key={i} style={{ gridColumn: start ? `${start} / span ${cs}` : `span ${cs}`, gridRow: rs > 1 ? `1 / span ${rs}` : undefined }}
              className={`${k === 'I' ? 'bg-[#6B6B6B]' : 'bg-[#D4D4D4]'} ${s.wide ? (small ? 'h-3' : 'h-8') : h} ${rs > 1 ? '!h-auto' : ''}`} />
          );
        })}
      </div>
    </div>
  );
}

/** Bảng chọn kiểu khối: theo nhóm, mỗi kiểu có sơ đồ (ô đậm = ảnh bạn tải lên, ô nhạt = sản phẩm). */
function BlockGallery({ open, current, onClose, onPick }) {
  return (
    <Modal isOpen={open} onClose={onClose} title={current ? 'Đổi kiểu khối' : 'Thêm khối'} size="xl">
      <p className="text-xs text-[#6B6B6B] mb-4">Ô đậm = ảnh giới thiệu / quảng cáo bạn tải lên · ô nhạt = sản phẩm.</p>
      <div className="space-y-6 max-h-[65vh] overflow-y-auto pr-1">
        {GROUPS.map((g) => (
          <div key={g}>
            <p className="text-xs uppercase tracking-normal font-medium text-[#111] mb-2">{g}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Object.entries(BLOCK_TYPES).filter(([, d]) => d.group === g).map(([type, d]) => (
                <button key={type} type="button" onClick={() => onPick(type)}
                  className={`text-left border p-3 transition-colors ${type === current ? 'border-[#111] bg-[#FAFAFA]' : 'border-[#E5E5E5] hover:border-[#111]'}`}>
                  <Diagram type={type} />
                  <p className="mt-2 text-xs text-[#111]">{d.label}</p>
                  <p className="text-[10px] text-[#6B6B6B]">
                    {[d.products[1] && (type === 'rail' ? '5–30 sản phẩm' : `${d.products[1]} sản phẩm`), d.images && `${d.images} ảnh`].filter(Boolean).join(' · ')}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/* ───────────── ô ảnh / ô sản phẩm ───────────── */

/** 1 ảnh tải lên: ảnh + link khi bấm (tùy chọn) + chú thích ngắn (tùy chọn). */
function ImageSlot({ index, total, image, onChange }) {
  const linkBad = image.link && !/^(\/(?!\/)|https:\/\/)/.test(image.link);
  return (
    <div className="space-y-2">
      <ImageUploader label={total > 1 ? `Ảnh ${index + 1}` : 'Ảnh'} folder="site" aspect="aspect-[4/5]"
        value={image.url} onChange={(url) => onChange({ url: url || '' })} />
      <input value={image.link} onChange={(e) => onChange({ link: e.target.value.trim() })} placeholder="Link khi bấm (vd /collections/…) — tùy chọn"
        className={`w-full border px-2 py-1.5 text-xs focus:outline-none ${linkBad ? 'border-[#FCA5A5]' : 'border-[#E5E5E5] focus:border-[#111]'}`} />
      <input value={image.caption} maxLength={MAX_CAPTION} onChange={(e) => onChange({ caption: e.target.value })} placeholder="Chú thích dưới ảnh — tùy chọn"
        className="w-full border border-[#E5E5E5] px-2 py-1.5 text-xs focus:outline-none focus:border-[#111]" />
    </div>
  );
}

function ProductSlots({ block, bi, byId, onPick, onClear, onAddRail, onRemoveRail }) {
  const slot = (si, cls = '') => (
    <Slot key={si} product={byId.get(block.productIds[si])} label={`Ô ${si + 1} của khối #${bi + 1}`} className={cls}
      onPick={() => onPick(si)} onClear={() => onClear(si)}
      onRemove={block.type === 'rail' && block.productIds.length > 5 ? () => onRemoveRail(si) : null} />
  );
  if (block.type === 'rail') {
    return (
      <div className="flex gap-2 overflow-x-auto pb-1">
        {block.productIds.map((_, si) => slot(si, 'w-28 shrink-0'))}
        {block.productIds.length < 30 && (
          <button type="button" onClick={onAddRail} className="w-28 shrink-0 aspect-[4/5] border border-dashed border-[#D4D4D4] text-[11px] text-[#6B6B6B] hover:border-[#111]">
            + Thêm ô
          </button>
        )}
      </div>
    );
  }
  const n = block.productIds.length;
  const cols = n <= 2 ? 'grid-cols-2 max-w-md' : n === 3 ? 'grid-cols-3 max-w-xl' : 'grid-cols-4 max-w-2xl';
  return <div className={`grid gap-2 ${cols}`}>{block.productIds.map((_, si) => slot(si))}</div>;
}

function Slot({ product, label, className = '', onPick, onClear, onRemove }) {
  return (
    <div className={`relative ${className}`}>
      <button type="button" onClick={onPick} aria-label={product ? `${label}: ${product.name} — đổi` : `${label}: chọn sản phẩm`}
        className={`block w-full aspect-[4/5] overflow-hidden text-[11px] ${product ? 'bg-[#F5F5F5]' : 'border border-dashed border-[#D4D4D4] text-[#6B6B6B] hover:border-[#111]'}`}>
        {product ? <img src={product.images?.[0]} alt="" className="w-full h-full object-cover" /> : '+ Chọn sản phẩm'}
      </button>
      {product && (
        <>
          <p className="mt-1 text-[10px] leading-tight text-[#111] line-clamp-2">{product.name}</p>
          {soldOut(product) && <span className="absolute top-1 left-1 bg-[#B91C1C] text-white text-[9px] px-1">Hết hàng</span>}
          <button type="button" onClick={onClear} aria-label={`${label}: bỏ sản phẩm`}
            className="absolute top-1 right-1 bg-white/90 p-0.5 hover:bg-white"><X size={12} /></button>
        </>
      )}
      {onRemove && !product && (
        <button type="button" onClick={onRemove} aria-label={`${label}: xóa ô`} className="absolute top-1 right-1 bg-white/90 p-0.5 hover:bg-white"><X size={12} /></button>
      )}
    </div>
  );
}

/** Hộp chọn sản phẩm: tìm theo từng từ trong tên (không dấu cũng được); sản phẩm đang ở ô khác có nhãn, chọn thì chuyển sang ô này. */
function ProductPicker({ open, onClose, products, placement, current, onChoose }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    // Tìm theo từng từ (không dấu, không cần đúng thứ tự): "hoodie blue" → "SSMA IGIFMS HOODIE - BLUE"
    const words = fold(q).split(/\s+/).filter(Boolean);
    return words.length ? products.filter((p) => { const name = fold(p.name); return words.every((w) => name.includes(w)); }) : products;
  }, [q, products]);
  const close = () => { setQ(''); onClose(); };
  return (
    <Modal isOpen={open} onClose={close} title="Chọn sản phẩm" size="xl">
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên sản phẩm…"
        className="w-full border-b border-[#E5E5E5] px-0 py-2 mb-4 text-sm focus:outline-none focus:border-[#111]" />
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 max-h-[60vh] overflow-y-auto">
        {list.map((p) => {
          const at = placement.get(p._id);
          return (
            <button key={p._id} type="button" onClick={() => { setQ(''); onChoose(p._id); }}
              className={`text-left group ${p._id === current ? 'ring-2 ring-black ring-offset-2' : ''}`}>
              <div className="relative aspect-[4/5] bg-[#F5F5F5] overflow-hidden">
                <img src={p.images?.[0]} alt="" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform" />
                {soldOut(p) && <span className="absolute top-1 left-1 bg-[#B91C1C] text-white text-[9px] px-1">Hết hàng</span>}
                {at && <span className="absolute bottom-1 left-1 bg-black text-white text-[9px] px-1">Đang ở khối #{at.block + 1}</span>}
              </div>
              <p className="mt-1 text-[11px] leading-tight text-[#111] line-clamp-2">{p.name}</p>
              <p className="text-[10px] text-[#6B6B6B]">{formatVND(p.price)}</p>
            </button>
          );
        })}
        {list.length === 0 && <p className="col-span-full text-sm text-[#6B6B6B]">Không tìm thấy sản phẩm.</p>}
      </div>
    </Modal>
  );
}
