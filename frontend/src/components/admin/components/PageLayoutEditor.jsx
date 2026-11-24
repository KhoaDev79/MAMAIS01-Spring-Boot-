"use client";
/* eslint-disable @next/next/no-img-element -- ảnh xem trước nhỏ trong trang quản trị */
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowUp, ArrowDown, Trash2, Plus, X, ExternalLink, Shapes, Copy, Eye, EyeOff, ChevronLeft, ChevronRight,
  Upload, Loader2, Pencil, ChevronUp,
} from 'lucide-react';
import Spinner from '@/components/ui/Spinner';
import Modal from '@/components/ui/Modal';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getPageLayoutAPI, savePageLayoutAPI, clearPageLayoutAPI } from '@/api/pageLayoutApi';
import { getSiteImagesAPI, uploadImageAPI } from '@/api/uploadApi';
import { getFeaturedProductsAPI, getProductByIdAPI, getProductsAPI } from '@/api/productApi';
import { defaultSiteImage, overrideOf, isVideoUrl, videoPoster, IMAGE_TYPES, VIDEO_TYPES } from '@/lib/siteImages';
import { formatDate } from '@/utils/formatCurrency';
import {
  BLOCK_TYPES, BLOCK_GROUPS, PAGES, PRESETS, LIMITS,
  emptyBlock, blockError, toPayload, refreshPageLayout,
} from '@/lib/pageBlocks';

/**
 * Admin → Product Grid → "Bố cục The New / Trang chủ": admin tự xếp khối nào, ảnh nào, chữ gì nằm ở đâu.
 * - 14 kiểu khối (ảnh tràn màn hình, lưới ảnh ghép, ảnh trong lề, ảnh + chữ, chữ, sản phẩm) — chọn qua bảng có sơ đồ;
 *   ảnh / video tải lên ngay trong khối; sửa chữ dải chữ; đổi thứ tự, đổi kiểu, nhân bản, ẩn.
 * - Mẫu trang dựng sẵn: đổi cả trang nhanh (ảnh đang có được rót vào khối mới). "Về mặc định" = bố cục trong code.
 */

const VIDEO_MAX_MB = 100;
const IMAGE_MAX_MB = 10;
let seq = 0;
const withKey = (b) => ({ ...b, key: `b${Date.now()}-${seq++}` });

/** Khối (từ server hoặc bố cục mặc định) → bản chỉnh được: ô ảnh mặc định (slot) đổi thành link ảnh thật. */
function toEditable(b, slotUrl) {
  return withKey({
    ...emptyBlock(b.type),
    type: b.type,
    hidden: Boolean(b.hidden),
    kicker: b.kicker || '', title: b.title || '', tagline: b.tagline || '',
    notes: [...(b.notes || [])], items: [...(b.items || [])],
    media: BLOCK_TYPES[b.type]?.slots
      // ô sản phẩm: lưới 2×2 luôn đủ 4 ô (ô trống = tự lấy nổi bật); dải vuốt ngang: đúng các món đã chọn
      ? Array.from({ length: BLOCK_TYPES[b.type].fixedCount || (b.media || []).length }, (_, i) => {
        const m = b.media?.[i] || {};
        return { url: m.url || '', caption: m.caption || '', product: m.product || '' };
      })
      : (b.media || []).map((m) => ({ url: m.url || slotUrl(m.slot) || '', caption: m.caption || '' })),
    ...(BLOCK_TYPES[b.type]?.products ? { count: b.count || 12 } : {}),
  });
}

export default function PageLayoutEditor({ page }) {
  const load = useCallback(async () => {
    const [{ data: l }, { data: si }] = await Promise.all([getPageLayoutAPI(page), getSiteImagesAPI().catch(() => ({ data: {} }))]);
    return { layout: l.layout || null, overrides: si.images || {} };
  }, [page]);
  const { data, isLoading, error, reload } = useAsyncData(load);

  if (isLoading && !data) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  if (error && !data) return <p className="py-20 text-center text-sm text-red-500">Không tải được dữ liệu bố cục.</p>;
  // key: tải lại (sau khi lưu / bỏ) → khởi tạo lại trình xếp từ dữ liệu mới
  return <Editor key={`${page}-${data.layout?.updatedAt || 'default'}`} page={page} layout={data.layout} overrides={data.overrides} onSaved={reload} />;
}

function Editor({ page, layout, overrides, onSaved }) {
  const cfg = PAGES[page];
  const slotUrl = (key) => (key ? overrideOf(overrides, key) || defaultSiteImage(key) : '');
  const [blocks, setBlocks] = useState(() => (layout?.blocks || cfg.defaults).map((b) => toEditable(b, slotUrl)));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [gallery, setGallery] = useState(null); // { mode: 'add', at } | { mode: 'change', block }
  const [open, setOpen] = useState(() => new Set()); // khối đang mở để sửa (theo key)

  const update = (fn) => {
    setBlocks((bs) => fn(bs.map((b) => ({ ...b, notes: [...(b.notes || [])], items: [...(b.items || [])], media: (b.media || []).map((m) => ({ ...m })) }))));
    setDirty(true);
  };
  const errors = blocks.map((b) => blockError(b));
  const visibleCount = blocks.filter((b) => !b.hidden).length;
  const valid = blocks.length > 0 && blocks.length <= LIMITS.blocks && errors.every((e) => !e);
  const toggleOpen = (key) => setOpen((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });

  /* ── thao tác khối ── */
  const pickType = (type) => {
    if (gallery?.mode === 'change') {
      const bi = gallery.block;
      update((bs) => {
        const old = bs[bi];
        const def = BLOCK_TYPES[type];
        const [min, max, step] = def.media;
        // giữ ảnh cũ trong giới hạn của kiểu mới; thiếu thì thêm ô trống cho đủ, lưới thì làm tròn theo bước
        let n = Math.min(max, Math.max(min, old.media.length));
        if (step > 1) n = Math.max(min, Math.min(max, Math.ceil(n / step) * step));
        // ô sản phẩm: luôn đủ ô, bắt đầu trống (ảnh lookbook của khối cũ không phải ảnh sản phẩm)
        const keep = !def.slots || BLOCK_TYPES[old.type]?.slots;
        if (def.slots) n = def.fixedCount || (keep ? Math.min(max, old.media.length) : 0);
        const media = Array.from({ length: n }, (_, i) => ({
          url: '', caption: '', ...(keep ? old.media[i] : {}), ...(def.slots ? { product: (keep && old.media[i]?.product) || '' } : {}),
        }));
        bs[bi] = { ...old, type, media, ...(def.products ? { count: old.count || 12 } : {}) };
        return bs;
      });
    } else {
      const at = gallery?.at ?? blocks.length;
      const b = withKey(emptyBlock(type));
      update((bs) => { bs.splice(at, 0, b); return bs; });
      if (BLOCK_TYPES[type].media[1] > 0) setOpen((s) => new Set(s).add(b.key));
    }
    setGallery(null);
  };
  const move = (bi, d) => update((bs) => { const [b] = bs.splice(bi, 1); bs.splice(bi + d, 0, b); return bs; });
  const remove = (bi) => update((bs) => bs.filter((_, i) => i !== bi));
  const duplicate = (bi) => update((bs) => { bs.splice(bi + 1, 0, withKey({ ...bs[bi] })); return bs; });
  const toggleHidden = (bi) => update((bs) => { bs[bi].hidden = !bs[bi].hidden; return bs; });
  const patch = (bi, p) => update((bs) => { bs[bi] = { ...bs[bi], ...p }; return bs; });
  const setMedia = (bi, mi, p) => update((bs) => { bs[bi].media[mi] = { ...bs[bi].media[mi], ...p }; return bs; });
  const moveMedia = (bi, mi, d) => update((bs) => { const [m] = bs[bi].media.splice(mi, 1); bs[bi].media.splice(mi + d, 0, m); return bs; });
  const addMedia = (bi) => update((bs) => {
    const [, max, step] = BLOCK_TYPES[bs[bi].type].media;
    for (let i = 0; i < step && bs[bi].media.length < max; i++) bs[bi].media.push({ url: '', caption: '', product: '' });
    return bs;
  });
  const removeMedia = (bi, mi) => update((bs) => { bs[bi].media.splice(mi, 1); return bs; });
  const removeLastRow = (bi) => update((bs) => {
    const [min, , step] = BLOCK_TYPES[bs[bi].type].media;
    if (bs[bi].media.length - step >= min) bs[bi].media.splice(-step, step);
    return bs;
  });

  /** Áp dụng mẫu: ảnh (kèm chú thích) đang có trong bố cục được rót lần lượt vào khối mới, thiếu thì dùng lại từ đầu. */
  const applyPreset = (pr) => {
    if (blocks.length && !window.confirm(`Thay toàn bộ bố cục đang xếp bằng mẫu "${pr.label}"? (Chưa lưu thì tải lại trang để bỏ.)`)) return;
    const pool = blocks.flatMap((b) => b.media).filter((m) => m.url);
    let k = 0;
    const take = () => (pool.length ? { ...pool[k++ % pool.length] } : { url: '', caption: '' });
    const texts = blocks.filter((b) => b.title || b.kicker);
    let t = 0;
    update(() => pr.types.map((type) => {
      const b = emptyBlock(type);
      b.media = b.media.map(take);
      const src = texts[t++ % Math.max(1, texts.length)];
      if (src) Object.assign(b, { kicker: src.kicker, title: src.title, tagline: src.tagline, notes: [...src.notes] });
      return withKey(b);
    }));
  };

  const resetToDefault = () => {
    if (!window.confirm('Đưa trình xếp về bố cục mặc định? (Chưa lưu thì trang ngoài vẫn như cũ.)')) return;
    update(() => cfg.defaults.map((b) => toEditable(b, slotUrl)));
  };

  const save = async () => {
    setSaving(true);
    try {
      await savePageLayoutAPI(page, blocks.map((b) => toPayload(b)));
      toast.success(`Đã lưu bố cục ${cfg.label}`);
      setDirty(false);
      refreshPageLayout(page);
      onSaved();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Lưu bố cục thất bại');
    } finally {
      setSaving(false);
    }
  };

  const backToDefault = async () => {
    if (!window.confirm(`Bỏ bố cục tự xếp? Trang ${cfg.label} sẽ quay về bố cục mặc định.`)) return;
    try {
      await clearPageLayoutAPI(page);
      toast.success(`Trang ${cfg.label} đã về bố cục mặc định`);
      refreshPageLayout(page);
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
            {layout ? <>Đang dùng <strong>bố cục tự xếp</strong> · lưu lúc {formatDate(layout.updatedAt)}</> : <>Đang dùng <strong>bố cục mặc định</strong></>}
            {dirty && <span className="ml-2 text-[#92400E]">· có thay đổi chưa lưu</span>}
          </p>
          <p className="text-xs text-[#6B6B6B] max-w-2xl">
            {blocks.length} khối ({visibleCount} đang hiện, tối đa {LIMITS.blocks}).{cfg.note ? ` ${cfg.note}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <a href={cfg.path} target="_blank" rel="noopener noreferrer" className={`${btn} text-[#111] border border-[#E5E5E5] hover:border-[#111]`}>
            <ExternalLink size={14} /> Xem trang
          </a>
          {layout && <button type="button" onClick={backToDefault} className={`${btn} text-[#B91C1C] border border-[#FCA5A5] hover:bg-[#FEF2F2]`}>Về mặc định</button>}
          <button type="button" onClick={save} disabled={!valid || !dirty || saving} className={`${btn} text-white bg-black hover:bg-black/80`}>
            {saving ? 'Đang lưu…' : 'Lưu bố cục'}
          </button>
        </div>
      </div>

      {/* Mẫu dựng sẵn */}
      <section>
        <p className="text-xs uppercase tracking-normal font-medium text-[#111] mb-3">Mẫu dựng sẵn</p>
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          {PRESETS.map((pr) => (
            <button key={pr.id} type="button" onClick={() => applyPreset(pr)}
              className="text-left border border-[#E5E5E5] p-3 hover:border-[#111] transition-colors">
              <div className="space-y-1 mb-2">{pr.types.slice(0, 5).map((t, i) => <Diagram key={i} shape={BLOCK_TYPES[t]?.shape} small />)}</div>
              <p className="text-xs font-medium text-[#111]">{pr.label}</p>
              <p className="text-[11px] text-[#6B6B6B] leading-snug">{pr.note}</p>
            </button>
          ))}
          <button type="button" onClick={resetToDefault}
            className="text-left border border-dashed border-[#D4D4D4] p-3 hover:border-[#111] transition-colors">
            <p className="text-xs font-medium text-[#111]">Bố cục mặc định</p>
            <p className="text-[11px] text-[#6B6B6B] leading-snug">Như trang lúc chưa xếp, rồi chỉnh tiếp</p>
          </button>
        </div>
        <p className="mt-2 text-[11px] text-[#6B6B6B]">Mẫu dùng lại ảnh và chữ đang có trong bố cục — đổi ảnh từng khối sau.</p>
      </section>

      {blocks.length === 0 && (
        <div className="border border-dashed border-[#D4D4D4] p-10 text-center space-y-2">
          <p className="text-sm text-[#111]">Chưa có khối nào.</p>
          <p className="text-xs text-[#6B6B6B]">Chọn 1 mẫu ở trên, hoặc bấm <strong>Thêm khối</strong> bên dưới.</p>
        </div>
      )}

      {/* Các khối */}
      <ol className="space-y-3">
        {blocks.map((b, bi) => {
          const def = BLOCK_TYPES[b.type];
          const isOpen = open.has(b.key);
          const iconBtn = 'p-1.5 hover:bg-[#F5F5F5] disabled:opacity-30';
          return (
            <li key={b.key} className={`border ${errors[bi] ? 'border-[#FCA5A5]' : 'border-[#E5E5E5]'} ${b.hidden ? 'bg-[#FAFAFA]' : 'bg-white'}`}>
              <div className="flex flex-wrap items-center gap-3 p-3">
                <span className="text-xs font-semibold text-[#111] w-6">#{bi + 1}</span>
                <div className={`w-20 ${b.hidden ? 'opacity-40' : ''}`}><Diagram shape={def?.shape} small /></div>
                <div className="min-w-0">
                  <p className="text-xs text-[#111]">{def?.label || b.type}{b.hidden && <span className="ml-2 text-[10px] uppercase text-[#6B6B6B]">· đang ẩn</span>}</p>
                  {(b.title || b.kicker) && <p className="text-[11px] text-[#6B6B6B] truncate max-w-[340px]">{[b.kicker, b.title].filter(Boolean).join(' — ')}</p>}
                  {errors[bi] && <p className="text-[11px] text-[#B91C1C]">{errors[bi]}</p>}
                </div>
                {/* ảnh thu nhỏ của khối */}
                {b.media.length > 0 && (
                  <button type="button" onClick={() => toggleOpen(b.key)} className="flex gap-1" aria-label="Sửa ảnh của khối">
                    {b.media.slice(0, 6).map((m, i) => <Thumb key={i} url={m.url} />)}
                    {b.media.length > 6 && <span className="self-center text-[10px] text-[#6B6B6B]">+{b.media.length - 6}</span>}
                  </button>
                )}
                <div className="ml-auto flex items-center gap-0.5">
                  <button type="button" onClick={() => toggleOpen(b.key)} className="inline-flex items-center gap-1 text-[11px] px-2 py-1 border border-[#E5E5E5] hover:border-[#111] mr-1">
                    {isOpen ? <><ChevronUp size={12} /> Thu gọn</> : <><Pencil size={12} /> Sửa</>}
                  </button>
                  <button type="button" onClick={() => setGallery({ mode: 'change', block: bi })}
                    className="inline-flex items-center gap-1 text-[11px] px-2 py-1 border border-[#E5E5E5] hover:border-[#111] mr-1"><Shapes size={12} /> Đổi kiểu</button>
                  <button type="button" onClick={() => toggleHidden(bi)} aria-label={b.hidden ? 'Hiện khối' : 'Ẩn khối'} title={b.hidden ? 'Hiện khối' : 'Ẩn khối'} className={iconBtn}>
                    {b.hidden ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                  <button type="button" onClick={() => move(bi, -1)} disabled={bi === 0} aria-label="Lên trên" className={iconBtn}><ArrowUp size={15} /></button>
                  <button type="button" onClick={() => move(bi, 1)} disabled={bi === blocks.length - 1} aria-label="Xuống dưới" className={iconBtn}><ArrowDown size={15} /></button>
                  <button type="button" onClick={() => duplicate(bi)} disabled={blocks.length >= LIMITS.blocks} aria-label="Nhân bản khối" title="Nhân bản" className={iconBtn}><Copy size={15} /></button>
                  <button type="button" onClick={() => remove(bi)} aria-label="Xóa khối" className={`${iconBtn} text-[#B91C1C] hover:bg-[#FEF2F2]`}><Trash2 size={15} /></button>
                </div>
              </div>

              {isOpen && (
                <BlockFields b={b} bi={bi} onPatch={(p) => patch(bi, p)} onMedia={(mi, p) => setMedia(bi, mi, p)}
                  onMoveMedia={(mi, d) => moveMedia(bi, mi, d)} onAddMedia={() => addMedia(bi)}
                  onRemoveMedia={(mi) => removeMedia(bi, mi)} onRemoveRow={() => removeLastRow(bi)} />
              )}

              <div className="px-3 pb-2">
                <button type="button" onClick={() => setGallery({ mode: 'add', at: bi + 1 })} disabled={blocks.length >= LIMITS.blocks}
                  className="text-[11px] text-[#6B6B6B] hover:text-[#111] disabled:opacity-40">+ Thêm khối dưới đây</button>
              </div>
            </li>
          );
        })}
      </ol>

      <button type="button" onClick={() => setGallery({ mode: 'add' })} disabled={blocks.length >= LIMITS.blocks}
        className={`${btn} text-[#111] border border-[#111] hover:bg-[#F5F5F5]`}>
        <Plus size={14} /> Thêm khối
      </button>

      <BlockGallery open={Boolean(gallery)} current={gallery?.mode === 'change' ? blocks[gallery.block]?.type : null}
        onClose={() => setGallery(null)} onPick={pickType} />
    </div>
  );
}

/* ───────────── sửa 1 khối: ảnh / video + chữ ───────────── */

function BlockFields({ b, bi, onPatch, onMedia, onMoveMedia, onAddMedia, onRemoveMedia, onRemoveRow }) {
  const def = BLOCK_TYPES[b.type];
  const [min, max, step] = def.media;
  const input = 'w-full border border-[#E5E5E5] px-2 py-1.5 text-xs focus:outline-none focus:border-[#111]';
  const lines = (v) => v.split('\n');
  return (
    <div className="border-t border-[#E5E5E5] p-4 space-y-5">
      {max > 0 && (
        <div>
          {def.slots && (
            <p className="text-[11px] text-[#6B6B6B] mb-2">
              {def.fixedCount
                ? 'Mỗi ô: bấm "Chọn sản phẩm" → chọn sản phẩm trong shop → chọn ảnh muốn hiện. Ô để trống tự lấy sản phẩm nổi bật.'
                : `Sản phẩm tự chọn, theo thứ tự (tối đa ${max}). Chọn ít hơn "Số sản phẩm" thì phần còn lại tự lấy sản phẩm nổi bật; không chọn món nào = tự lấy hết.`}
            </p>
          )}
          {def.slots && !def.fixedCount && b.media.length === 0 && (
            <AutoProducts count={Number(b.count) || 12}
              onEdit={(list) => onPatch({ media: list.map((p) => ({ url: p.images?.[0] || '', caption: '', product: p._id })) })} />
          )}
          <p className={`text-[11px] uppercase text-[#111] mb-2 ${def.slots ? 'hidden' : ''}`}>
            Ảnh{def.video ? ' / video' : ''} ({b.media.length}{min === max ? '' : ` · ${min}–${max}${step > 1 ? `, mỗi hàng ${step}` : ''}`})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {b.media.map((m, mi) => def.slots ? (
              <ProductSlot key={mi} media={m} index={mi} total={b.media.length} label={`Khối #${bi + 1} — ô ${mi + 1}`}
                onChange={(p) => onMedia(mi, p)} onMove={(d) => onMoveMedia(mi, d)}
                onRemove={def.fixedCount ? null : () => onRemoveMedia(mi)} />
            ) : (
              <MediaSlot key={mi} media={m} index={mi} total={b.media.length} video={def.video} label={`Khối #${bi + 1} — ảnh ${mi + 1}`}
                onChange={(p) => onMedia(mi, p)} onMove={(d) => onMoveMedia(mi, d)}
                onRemove={step === 1 && b.media.length > min ? () => onRemoveMedia(mi) : null} />
            ))}
            {def.slots && !def.fixedCount && b.media.length < max && (
              <AddProductButton onAdd={(product, url) => onPatch({ media: [...b.media, { url, caption: '', product: product._id }] })} />
            )}
            {b.media.length < max && !def.slots && (
              <button type="button" onClick={onAddMedia}
                className="aspect-[3/4] border border-dashed border-[#D4D4D4] text-[11px] text-[#6B6B6B] hover:border-[#111]">
                + Thêm {step > 1 ? `1 hàng (${step} ảnh)` : 'ảnh'}
              </button>
            )}
          </div>
          {step > 1 && !def.slots && b.media.length - step >= min && (
            <button type="button" onClick={onRemoveRow} className="mt-2 text-[11px] text-[#B91C1C] hover:underline">− Bớt hàng ảnh cuối</button>
          )}
        </div>
      )}

      {def.text && (
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-[11px] text-[#6B6B6B]">Nhãn nhỏ (vd Chapter 01)
            <input value={b.kicker} maxLength={LIMITS.text} onChange={(e) => onPatch({ kicker: e.target.value })} className={`${input} mt-1`} />
          </label>
          <label className="text-[11px] text-[#6B6B6B]">Tiêu đề
            <input value={b.title} maxLength={LIMITS.text} onChange={(e) => onPatch({ title: e.target.value })} className={`${input} mt-1`} />
          </label>
          <label className="text-[11px] text-[#6B6B6B]">Câu giới thiệu
            <input value={b.tagline} maxLength={LIMITS.text} onChange={(e) => onPatch({ tagline: e.target.value })} className={`${input} mt-1`} />
          </label>
          <label className="text-[11px] text-[#6B6B6B] md:col-span-2">Mô tả — cột phải dải chữ (mỗi dòng 1 dòng, tối đa {LIMITS.notes})
            <textarea rows={3} value={b.notes.join('\n')} onChange={(e) => onPatch({ notes: lines(e.target.value) })} className={`${input} mt-1`} />
          </label>
          <label className="text-[11px] text-[#6B6B6B]">Danh sách đánh số — cột trái (mỗi dòng 1 mục; để trống thì dùng chú thích ảnh)
            <textarea rows={3} value={b.items.join('\n')} onChange={(e) => onPatch({ items: lines(e.target.value) })} className={`${input} mt-1`} />
          </label>
          {def.products && !def.fixedCount && (
            <label className="text-[11px] text-[#6B6B6B]">Số sản phẩm ({LIMITS.products[0]}–{LIMITS.products[1]}, nổi bật trước rồi hàng mới)
              <input type="number" min={LIMITS.products[0]} max={LIMITS.products[1]} value={b.count}
                onChange={(e) => onPatch({ count: Number(e.target.value) })} className={`${input} mt-1`} />
            </label>
          )}
          <p className="md:col-span-3 text-[10px] text-[#6B6B6B]">Mẹo cân đối: số dòng cột phải (tiêu đề + câu giới thiệu + mô tả) nên bằng số dòng danh sách bên trái.</p>
        </div>
      )}
    </div>
  );
}

/** Tải 1 ảnh / video lên (kiểm tra loại + dung lượng) → onUrl(url). progress: null hoặc 0–100. */
function useUpload(video, onUrl) {
  const [progress, setProgress] = useState(null);
  const accept = [...IMAGE_TYPES, ...(video ? VIDEO_TYPES : [])];
  const upload = async (file) => {
    if (!file) return;
    if (!accept.includes(file.type)) return toast.error(video ? 'Chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF hoặc video MP4, WebM, MOV' : 'Chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF');
    const isVideo = VIDEO_TYPES.includes(file.type);
    if (isVideo && file.size > VIDEO_MAX_MB * 1024 * 1024) return toast.error(`Video quá lớn (tối đa ${VIDEO_MAX_MB} MB)`);
    if (!isVideo && file.size > IMAGE_MAX_MB * 1024 * 1024) return toast.error(`Ảnh quá lớn (tối đa ${IMAGE_MAX_MB} MB)`);
    setProgress(0);
    try {
      const res = await uploadImageAPI(file, 'site', setProgress);
      onUrl(res.url);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Tải lên thất bại');
    } finally {
      setProgress(null);
    }
  };
  return { progress, accept, upload };
}

/** 1 ô ảnh / video: xem trước, tải lên (kéo thả hoặc bấm), chú thích, đổi vị trí, xóa. */
function MediaSlot({ media, index, total, video, label, onChange, onMove, onRemove }) {
  const [over, setOver] = useState(false);
  const { progress, accept, upload } = useUpload(video, (url) => onChange({ url }));

  return (
    <div className="space-y-1.5">
      <div className={`relative aspect-[3/4] overflow-hidden ${media.url ? 'bg-[#F5F5F5]' : 'border border-dashed'} ${over ? 'border-[#111] bg-[#F5F5F5]' : 'border-[#D4D4D4]'}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files?.[0]); }}>
        {media.url && (isVideoUrl(media.url)
          ? <video src={media.url} poster={videoPoster(media.url)} muted loop playsInline autoPlay aria-label={label} className="w-full h-full object-cover" />
          : <img src={media.url} alt={label} className="w-full h-full object-cover" />)}
        <label className={`absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 py-1.5 text-[10px] uppercase cursor-pointer
          ${media.url ? 'bg-white/90 text-[#111] hover:bg-white' : 'inset-y-0 text-[#6B6B6B] hover:text-[#111]'}`}>
          <Upload size={11} /> {media.url ? 'Đổi' : `Tải ${video ? 'ảnh / video' : 'ảnh'}`}
          <input type="file" accept={accept.join(',')} hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {progress !== null && (
          <div className="absolute inset-0 bg-white/85 flex flex-col items-center justify-center gap-1 text-[11px] text-[#111]">
            <Loader2 size={16} className="animate-spin" /> {progress}%
          </div>
        )}
        <div className="absolute top-1 left-1 right-1 flex justify-between">
          <span className="bg-white/90 px-1 text-[10px] text-[#111]">{index + 1}</span>
          <span className="flex gap-0.5">
            {index > 0 && <button type="button" onClick={() => onMove(-1)} aria-label={`${label}: sang trái`} className="bg-white/90 p-0.5 hover:bg-white"><ChevronLeft size={12} /></button>}
            {index < total - 1 && <button type="button" onClick={() => onMove(1)} aria-label={`${label}: sang phải`} className="bg-white/90 p-0.5 hover:bg-white"><ChevronRight size={12} /></button>}
            {onRemove && <button type="button" onClick={onRemove} aria-label={`${label}: xóa`} className="bg-white/90 p-0.5 hover:bg-white"><X size={12} /></button>}
          </span>
        </div>
      </div>
      <input value={media.caption} maxLength={LIMITS.caption} onChange={(e) => onChange({ caption: e.target.value })}
        placeholder="Chú thích (vd Look 01)" aria-label={`${label}: chú thích`}
        className="w-full border border-[#E5E5E5] px-2 py-1 text-[11px] focus:outline-none focus:border-[#111]" />
    </div>
  );
}

/**
 * 1 ô sản phẩm (khối sản phẩm có `slots`): bấm "Chọn sản phẩm" → bảng sản phẩm trong shop → chọn ảnh của sản phẩm đó.
 * Lưới 2×2: ô trống = tự lấy sản phẩm nổi bật. Dải vuốt ngang: có nút xóa ô.
 */
function ProductSlot({ media, index, total, label, onChange, onMove, onRemove }) {
  const [picked, setPicked] = useState(null); // sản phẩm của ô (tên, ảnh) — tải theo id
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!media.product) return undefined;
    let alive = true;
    getProductByIdAPI(media.product)
      .then(({ data }) => { if (alive) setPicked(data?.product || null); })
      .catch(() => { if (alive) setPicked(null); });
    return () => { alive = false; };
  }, [media.product]);
  const current = media.product && picked?._id === media.product ? picked : null;
  const preview = media.product ? (media.url || current?.images?.[0]) : null;

  return (
    <div className="space-y-1.5">
      <div className={`relative aspect-[4/5] overflow-hidden ${preview ? 'bg-[#F5F5F5]' : 'border border-dashed border-[#D4D4D4]'}`}>
        {preview
          ? <img src={preview} alt={label} className="w-full h-full object-contain" />
          : (
            <p className="absolute inset-0 flex items-center justify-center p-3 text-center text-[10px] text-[#6B6B6B]">
              {onRemove ? 'Chưa chọn sản phẩm' : 'Trống — tự lấy sản phẩm nổi bật'}
            </p>
          )}
        <button type="button" onClick={() => setPicking(true)}
          className="absolute inset-x-0 bottom-0 py-1.5 text-[10px] uppercase bg-white/90 text-[#111] hover:bg-white">
          {media.product ? 'Đổi sản phẩm / ảnh' : 'Chọn sản phẩm'}
        </button>
        <div className="absolute top-1 left-1 right-1 flex justify-between">
          <span className="bg-white/90 px-1 text-[10px] text-[#111]">{index + 1}</span>
          <span className="flex gap-0.5">
            {index > 0 && <button type="button" onClick={() => onMove(-1)} aria-label={`${label}: sang trái`} className="bg-white/90 p-0.5 hover:bg-white"><ChevronLeft size={12} /></button>}
            {index < total - 1 && <button type="button" onClick={() => onMove(1)} aria-label={`${label}: sang phải`} className="bg-white/90 p-0.5 hover:bg-white"><ChevronRight size={12} /></button>}
            {onRemove && <button type="button" onClick={onRemove} aria-label={`${label}: xóa`} className="bg-white/90 p-0.5 hover:bg-white"><X size={12} /></button>}
          </span>
        </div>
      </div>
      {media.product && (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="truncate text-[#111]">{current?.name || 'Đang tải…'}</span>
          {!onRemove && (
            <button type="button" onClick={() => { setPicked(null); onChange({ product: '', url: '' }); }}
              aria-label={`${label}: bỏ chọn sản phẩm`} className="shrink-0 text-[#B91C1C] hover:underline">Bỏ</button>
          )}
        </div>
      )}
      <ProductPicker open={picking} onClose={() => setPicking(false)} initial={current}
        onPick={(p, url) => { setPicked(p); onChange({ product: p._id, url }); setPicking(false); }} />
    </div>
  );
}

/** Nút "+ Thêm sản phẩm" của dải vuốt ngang: mở ngay bảng chọn sản phẩm → ảnh; chọn xong thêm vào cuối dải. */
function AddProductButton({ onAdd }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="aspect-[4/5] border border-dashed border-[#D4D4D4] text-[11px] text-[#6B6B6B] hover:border-[#111] hover:text-[#111]">
        + Thêm sản phẩm
      </button>
      <ProductPicker open={open} onClose={() => setOpen(false)} initial={null}
        onPick={(p, url) => { setOpen(false); onAdd(p, url); }} />
    </>
  );
}

/**
 * Dải vuốt ngang chưa chọn món nào: hiện đúng các sản phẩm ngoài trang đang tự lấy (nổi bật trước, rồi hàng mới — như
 * PageBlocks) + nút chuyển cả danh sách thành các ô để đổi / sắp xếp / xóa từng món.
 */
function AutoProducts({ count, onEdit }) {
  const [list, setList] = useState(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await getFeaturedProductsAPI();
        let items = data?.products || [];
        if (items.length < count) {
          const r = await getProductsAPI({ sort: 'createdAt', order: 'desc', limit: count });
          const seen = new Set(items.map((x) => x._id));
          items = [...items, ...(r.data?.products || []).filter((x) => !seen.has(x._id))];
        }
        if (alive) setList(items.slice(0, count));
      } catch {
        if (alive) setList([]);
      }
    })();
    return () => { alive = false; };
  }, [count]);

  return (
    <div className="mb-4 border border-[#E5E5E5] bg-[#FAFAFA] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p className="text-[11px] text-[#111]">
          Đang tự lấy {list ? list.length : '…'} sản phẩm (nổi bật trước, rồi hàng mới về):
        </p>
        <button type="button" disabled={!list?.length} onClick={() => onEdit(list)}
          className="text-[11px] px-2 py-1 border border-[#111] bg-[#111] text-white hover:opacity-80 disabled:opacity-40">
          Chỉnh danh sách này (đổi / sắp xếp / xóa từng món)
        </button>
      </div>
      {list === null ? <Spinner /> : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {list.map((p) => (
            <div key={p._id} className="w-16 shrink-0">
              <span className="block aspect-[4/5] bg-white overflow-hidden">
                {p.images?.[0] && <img src={p.images[0]} alt="" className="w-full h-full object-contain" />}
              </span>
              <span className="mt-0.5 block text-[9px] leading-tight text-[#6B6B6B] line-clamp-2">{p.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Bảng chọn: sản phẩm trong shop (tìm theo tên) → các ảnh của sản phẩm đó → bấm ảnh để chọn. */
function ProductPicker({ open, onClose, initial, onPick }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState(null);
  const [product, setProduct] = useState(null);
  const [browse, setBrowse] = useState(false); // đang ở bước chọn sản phẩm (kể cả khi ô đã có sản phẩm)
  const chosen = product || (browse ? null : initial);

  useEffect(() => {
    if (!open || chosen) return undefined;
    let alive = true;
    const t = setTimeout(() => {
      getProductsAPI({ limit: 100, ...(q.trim() ? { search: q.trim() } : {}) })
        .then(({ data }) => { if (alive) setList(data?.products || []); })
        .catch(() => { if (alive) setList([]); });
    }, q ? 250 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [open, q, chosen]);

  const close = () => { setProduct(null); setBrowse(false); setQ(''); onClose(); };
  const pick = (p, url) => { setProduct(null); setBrowse(false); setQ(''); onPick(p, url); };
  return (
    <Modal isOpen={open} onClose={close} title={chosen ? `Chọn ảnh — ${chosen.name}` : 'Chọn sản phẩm'} size="xl">
      {chosen ? (
        <div className="space-y-3">
          <button type="button" onClick={() => { setProduct(null); setBrowse(true); }}
            className="text-[11px] text-[#6B6B6B] hover:text-[#111]">← Chọn sản phẩm khác</button>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {(chosen.images || []).map((url, i) => (
              <button key={url} type="button" onClick={() => pick(chosen, url)} className="group text-left">
                <span className="block aspect-[4/5] bg-[#F5F5F5] overflow-hidden border border-transparent group-hover:border-[#111]">
                  <img src={url} alt={`${chosen.name} — ảnh ${i + 1}`} className="w-full h-full object-contain" />
                </span>
                <span className="mt-1 block text-[10px] text-[#6B6B6B]">Ảnh {i + 1}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm sản phẩm theo tên…" aria-label="Tìm sản phẩm"
            className="w-full border border-[#E5E5E5] px-3 py-2 text-xs focus:outline-none focus:border-[#111]" />
          {list === null ? <Spinner /> : list.length === 0 ? (
            <p className="text-xs text-[#6B6B6B]">Không có sản phẩm nào.</p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 max-h-[60vh] overflow-auto">
              {list.map((p) => (
                <button key={p._id} type="button" onClick={() => setProduct(p)} className="group text-left">
                  <span className="block aspect-[4/5] bg-[#F5F5F5] overflow-hidden border border-transparent group-hover:border-[#111]">
                    {p.images?.[0] && <img src={p.images[0]} alt="" className="w-full h-full object-contain" />}
                  </span>
                  <span className="mt-1 block text-[10px] text-[#111] line-clamp-2">{p.name}</span>
                  <span className="block text-[10px] text-[#6B6B6B]">{(p.images || []).length} ảnh</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function Thumb({ url }) {
  if (!url) return <span className="w-7 h-9 border border-dashed border-[#D4D4D4]" />;
  return isVideoUrl(url)
    ? <span className="w-7 h-9 bg-[#111] text-white text-[8px] flex items-center justify-center">VIDEO</span>
    : <img src={url} alt="" className="w-7 h-9 object-cover bg-[#F5F5F5]" />;
}

/* ───────────── sơ đồ minh họa + bảng chọn kiểu khối ───────────── */

/** Sơ đồ: I = ảnh (đậm), T = chữ (vạch), P = sản phẩm (nhạt), _ = trống. bleed = tràn mép, inset = trong lề. */
function Diagram({ shape, small = false }) {
  if (!shape) return null;
  const cells = typeof shape.cells === 'string' ? [...shape.cells] : shape.cells;
  const h = shape.h === 'tall' ? (small ? 'h-5' : 'h-14') : shape.h === 'wide' ? (small ? 'h-3' : 'h-9') : (small ? 'h-3' : 'h-10');
  return (
    <div className={shape.bleed ? '' : small ? 'px-1' : 'px-2'}>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${shape.cols}, minmax(0, 1fr))`, gap: shape.gapless ? 0 : (small ? 2 : 3) }}>
        {cells.map((c, i) => {
          const [k, span = 1] = Array.isArray(c) ? c : [c];
          const cls = k === 'I' ? 'bg-[#6B6B6B]' : k === 'P' ? 'bg-[#D4D4D4]' : k === 'T' ? 'flex flex-col justify-center gap-[3px] px-1' : '';
          return (
            <div key={i} style={{ gridColumn: `span ${span}` }} className={`${h} ${cls}`}>
              {k === 'T' && [70, 100, 55].map((w) => <span key={w} className="block h-[2px] bg-[#9A9A9A]" style={{ width: `${w}%` }} />)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Bảng chọn kiểu khối: theo nhóm, mỗi kiểu có sơ đồ. */
function BlockGallery({ open, current, onClose, onPick }) {
  const groups = BLOCK_GROUPS.map((g) => [g, Object.entries(BLOCK_TYPES).filter(([, d]) => d.group === g)]);
  return (
    <Modal isOpen={open} onClose={onClose} title={current ? 'Đổi kiểu khối' : 'Thêm khối'} size="xl">
      <p className="text-xs text-[#6B6B6B] mb-4">
        Ô đậm = ảnh / video bạn tải lên · vạch = chữ · ô nhạt = sản phẩm.
      </p>
      <div className="space-y-6 max-h-[65vh] overflow-y-auto pr-1">
        {groups.map(([g, list]) => (
          <div key={g}>
            <p className="text-xs uppercase tracking-normal font-medium text-[#111] mb-2">{g}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {list.map(([type, d]) => (
                <button key={type} type="button" onClick={() => onPick(type)}
                  className={`text-left border p-3 transition-colors ${type === current ? 'border-[#111] bg-[#FAFAFA]' : 'border-[#E5E5E5] hover:border-[#111]'}`}>
                  <Diagram shape={d.shape} />
                  <p className="mt-2 text-xs text-[#111]">{d.label}</p>
                  <p className="text-[10px] text-[#6B6B6B]">
                    {[d.media[1] > 0 && (d.media[0] === d.media[1] ? `${d.media[0]} ảnh` : `${d.media[0]}–${d.media[1]} ảnh`),
                        d.video && 'nhận video', d.products && 'sản phẩm tự lấy', d.text && 'có dải chữ'].filter(Boolean).join(' · ')}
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
