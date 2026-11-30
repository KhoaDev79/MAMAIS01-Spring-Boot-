"use client";
import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Search, X } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import SiteImage from '@/components/ui/SiteImage';
import ImageUploader from '@/components/admin/components/ImageUploader';
import ConfirmModal from '@/components/admin/promotions/ConfirmModal';
import Dropdown from '@/components/ui/Dropdown';
import FieldError from '@/components/ui/FieldError';
import useFieldErrors from '@/hooks/useFieldErrors';
import { getProductsAPI } from '@/api/productApi';
import {
  checkPromotionConflictsAPI, createPromotionAPI, promotionActionAPI, updatePromotionAPI,
} from '@/api/promotionApi';
import { CATEGORIES } from '@/utils/constants';
import { formatVND } from '@/utils/formatCurrency';
import {
  DISCOUNT_TYPES, ITEM_PERCENTS, PROMO_STATUS, PROMO_TYPES, expectedPrice, formatVn, isoToVnInput, listPriceOf, percentOff,
  percentOfCustom, priceForPercent, vnInputToIso,
} from './promotionUtils';

const EMPTY = {
  name: '', type: 'BLACK_FRIDAY', headline: '', description: '', marqueeText: '', slug: '', bannerUrl: '',
  discountType: 'PERCENT', discountValue: '', priority: 0, startsAt: '', endsAt: '',
};

const formOf = (p) => (p ? {
  name: p.name || '', type: p.type || 'CUSTOM', headline: p.headline || '', description: p.description || '',
  marqueeText: p.marqueeText || '', slug: p.slug || '', bannerUrl: p.bannerUrl || '',
  discountType: p.discountType || 'PERCENT', discountValue: p.discountType === 'CUSTOM' ? '' : p.discountValue ?? '',
  priority: p.priority ?? 0, startsAt: isoToVnInput(p.startsAt), endsAt: isoToVnInput(p.endsAt),
} : EMPTY);

const itemsOf = (p) => (p?.items || []).filter((i) => !i.missing).map((i) => ({
  productId: i.productId, name: i.name, image: i.image, category: i.category, isActive: i.isActive,
  price: i.price, listPrice: i.listPrice, customPrice: i.customPrice ?? '',
}));

const label = 'block text-[10px] uppercase tracking-normal font-medium text-[#6B6B6B] mb-1.5';
const input = 'w-full h-9 px-3 text-[13px] text-[#111] bg-white border border-[#E5E5E5] focus:border-[#111] focus:outline-none transition-colors disabled:bg-[#FAFAFA] disabled:text-[#6B6B6B]';
const section = 'flex items-center text-[11px] uppercase tracking-[0.08em] font-semibold text-[#111] mb-4';
const num = 'mr-3 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#111] text-[10px] font-medium';
const hint = 'mt-2 text-[11px] text-[#9E9E9E]';

/**
 * Tạo / sửa chương trình khuyến mãi. Giá sau giảm hiển thị ở đây chỉ là DỰ KIẾN (cùng quy tắc với server); server tự
 * tính lại và kiểm tra toàn bộ khi lưu. Chương trình đã kết thúc → chỉ xem.
 */
export default function PromotionFormModal({ isOpen, onClose, promotion, onSaved }) {
  const isEdit = Boolean(promotion);
  const readOnly = promotion?.status === 'ENDED';
  const [form, setForm] = useState(() => formOf(promotion));
  const [items, setItems] = useState(() => itemsOf(promotion));
  const [saving, setSaving] = useState(false);
  const [conflicts, setConflicts] = useState([]);
  const [takeOver, setTakeOver] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, message, confirmLabel, run }
  const fe = useFieldErrors('promo'); // lỗi từng ô: khung đỏ + focus ô sai

  // Mở modal / đổi chương trình đang sửa → nạp lại form (điều chỉnh state khi render, như CouponFormModal)
  const [prev, setPrev] = useState({ promotion, isOpen });
  if (prev.promotion !== promotion || prev.isOpen !== isOpen) {
    setPrev({ promotion, isOpen });
    setForm(formOf(promotion));
    setItems(itemsOf(promotion));
    setConflicts([]);
    setTakeOver(false);
    fe.reset();
  }

  const set = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    fe.clear(name);
    if (name === 'startsAt' || name === 'endsAt') { fe.clear('startsAt'); fe.clear('endsAt'); }
    if (name === 'discountType') { fe.clear('discountValue'); fe.clear('items'); }
  };
  const onChange = (e) => set(e.target.name, e.target.value);

  // ===== Bộ chọn sản phẩm: tìm kiếm + lọc danh mục, chọn nhiều (giá gốc từ trang quản trị: không có giá khuyến mãi)
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [results, setResults] = useState({ key: '', products: [] });
  const searchKey = `${query.trim()}|${category}`;
  const searching = isOpen && !readOnly && results.key !== searchKey;
  useEffect(() => {
    if (!isOpen || readOnly) return undefined;
    let ignore = false;
    const timer = setTimeout(() => {
      // Chỉ sản phẩm CÒN HÀNG (hết hàng thì không đưa vào chương trình)
      const params = { admin: 'true', limit: 100, sort: 'position', order: 'asc', availability: 'in-stock' };
      if (query.trim()) params.search = query.trim();
      if (category) params.category = category;
      getProductsAPI(params)
        .then(({ data }) => {
          // Lọc thêm theo tồn kho thực (PostgreSQL) của từng size: tổng tồn kho = 0 → bỏ
          const inStock = (data.products || []).filter((p) => (p.variants || []).reduce((n, v) => n + (Number(v.stock) || 0), 0) > 0);
          if (!ignore) setResults({ key: searchKey, products: inStock });
        })
        .catch(() => { if (!ignore) setResults({ key: searchKey, products: [] }); });
    }, 300);
    return () => { ignore = true; clearTimeout(timer); };
  }, [isOpen, readOnly, query, category, searchKey]);

  const selectedIds = useMemo(() => new Set(items.map((i) => i.productId)), [items]);
  const toItem = (p) => ({
    productId: p._id, name: p.name, image: p.images?.[0], category: p.category, isActive: p.isActive !== false,
    price: p.price, listPrice: listPriceOf(p.price, p.originalPrice), customPrice: '',
  });
  // sửa danh sách sản phẩm → bỏ lỗi đang báo ở mục Sản phẩm
  const changeItems = (fn) => { setItems(fn); fe.clear('items'); };
  const toggle = (p) => changeItems((list) => (selectedIds.has(p._id)
    ? list.filter((i) => i.productId !== p._id) : [...list, toItem(p)]));
  const unselected = results.products.filter((p) => !selectedIds.has(p._id));
  const addAll = () => changeItems((list) => [...list, ...unselected.map(toItem)]);
  const removeItem = (id) => changeItems((list) => list.filter((i) => i.productId !== id));
  // Giảm riêng cho từng sản phẩm: chọn mức % (5–70%) → lưu thành giá riêng = giá gốc × (100 − %) làm tròn 1.000đ
  const setItemPercent = (id, pct) => changeItems((list) => list.map((i) => (i.productId === id
    ? { ...i, customPrice: pct ? String(priceForPercent(i.listPrice, Number(pct))) : '' } : i)));
  const setAllPercent = (pct) => changeItems((list) => list.map((i) => ({
    ...i, customPrice: pct ? String(priceForPercent(i.listPrice, Number(pct))) : '',
  })));

  // ===== Dò trùng thời gian với chương trình khác (chỉ cảnh báo; admin chọn giữ hay gỡ khỏi chương trình cũ)
  const startsIso = vnInputToIso(form.startsAt);
  const endsIso = vnInputToIso(form.endsAt);
  const idsKey = items.map((i) => i.productId).sort().join(',');
  const loadConflicts = useCallback(() => {
    if (!idsKey || !startsIso || !endsIso || readOnly) return Promise.resolve([]);
    return checkPromotionConflictsAPI({ productIds: idsKey.split(','), startsAt: startsIso, endsAt: endsIso, excludeId: promotion?.id ?? null })
      .then(({ data }) => data.conflicts || [])
      .catch(() => []);
  }, [idsKey, startsIso, endsIso, readOnly, promotion?.id]);
  useEffect(() => {
    if (!isOpen) return undefined;
    let ignore = false;
    const timer = setTimeout(() => loadConflicts().then((c) => { if (!ignore) setConflicts(c); }), 400);
    return () => { ignore = true; clearTimeout(timer); };
  }, [isOpen, loadConflicts]);
  const nameOf = (id) => items.find((i) => i.productId === id)?.name || id;

  // ===== Kiểm tra trên trình duyệt (server kiểm tra lại toàn bộ)
  // Trả về [tên ô, lỗi] để tô đỏ + focus đúng ô; null = hợp lệ
  const validate = (publishing) => {
    if (form.name.trim().length < 2) return ['name', 'Vui lòng nhập tên chương trình (2–80 ký tự)'];
    if (!startsIso) return ['startsAt', 'Vui lòng chọn thời gian bắt đầu'];
    if (!endsIso) return ['endsAt', 'Vui lòng chọn thời gian kết thúc'];
    if (new Date(endsIso) <= new Date(startsIso)) return ['endsAt', 'Thời gian kết thúc phải sau thời gian bắt đầu'];
    const v = Number(form.discountValue);
    if (form.discountType === 'PERCENT' && !(v >= 1 && v <= 90)) return ['discountValue', 'Mức giảm phần trăm phải từ 1% đến 90%'];
    if (form.discountType === 'FIXED' && !(Number.isInteger(v) && v >= 1000)) return ['discountValue', 'Số tiền giảm phải là số nguyên từ 1.000đ'];
    if (form.discountType === 'CUSTOM' && items.some((i) => !i.customPrice)) return ['items', 'Kiểu "giảm riêng": chọn mức % cho từng sản phẩm'];
    const bad = items.find((i) => i.customPrice && (Number(i.customPrice) < 1000 || Number(i.customPrice) >= i.listPrice));
    if (bad) return ['items', `Mức giảm riêng của "${bad.name}" không hợp lệ (giá sau giảm phải từ 1.000đ và thấp hơn giá gốc)`];
    if (form.discountType === 'FIXED') {
      const over = items.find((i) => !i.customPrice && i.listPrice - v < 1000);
      if (over) return ['discountValue', `Số tiền giảm lớn hơn giá của "${over.name}"`];
    }
    if (publishing && items.length === 0) return ['items', 'Chương trình cần ít nhất 1 sản phẩm để công khai'];
    if (publishing && new Date(endsIso) <= new Date()) return ['endsAt', 'Thời gian kết thúc đã qua'];
    return null;
  };

  const payload = () => ({
    name: form.name.trim(), type: form.type, headline: form.headline, description: form.description,
    marqueeText: form.marqueeText, slug: form.slug.trim() || null, bannerUrl: form.bannerUrl || null,
    discountType: form.discountType, discountValue: form.discountType === 'CUSTOM' ? 0 : Number(form.discountValue),
    priority: Number(form.priority) || 0, startsAt: startsIso, endsAt: endsIso,
    items: items.map((i) => ({ productId: i.productId, customPrice: i.customPrice ? Number(i.customPrice) : null })),
    version: promotion?.version ?? null, takeOver: takeOver && conflicts.length > 0,
  });

  const save = async (publish) => {
    setSaving(true);
    try {
      const { data } = isEdit
        ? await updatePromotionAPI(promotion.id, payload())
        : await createPromotionAPI(payload());
      let saved = data.promotion;
      if (publish && saved.state === 'DRAFT') {
        saved = (await promotionActionAPI(saved.id, 'publish', saved.version)).data.promotion;
      }
      toast.success(publish ? 'Đã công khai chương trình' : 'Đã lưu chương trình');
      onSaved(saved);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Lưu thất bại');
    } finally {
      setSaving(false);
    }
  };

  const submit = (publish) => {
    const error = validate(publish);
    if (error) { fe.show({ [error[0]]: error[1] }); return; }
    if (takeOver && conflicts.length > 0) {
      setConfirm({
        title: 'Gỡ sản phẩm khỏi chương trình cũ?',
        message: `${conflicts.length} sản phẩm sẽ bị gỡ khỏi các chương trình khác đang trùng thời gian. Thao tác này áp dụng ngay khi lưu.`,
        confirmLabel: 'Gỡ & lưu',
        run: () => save(publish),
      });
      return;
    }
    if (publish) {
      const startsNow = new Date(startsIso) <= new Date();
      setConfirm({
        title: 'Công khai chương trình?',
        message: startsNow
          ? 'Chương trình sẽ hiển thị ngay trên website (Navbar, thanh thông báo trang chủ) và áp giá khuyến mãi.'
          : `Chương trình sẽ tự hiển thị lúc ${formatVn(startsIso)} (giờ Việt Nam).`,
        confirmLabel: 'Công khai',
        run: () => save(true),
      });
      return;
    }
    save(false);
  };

  const isDraft = !isEdit || promotion.state === 'DRAFT';
  const status = promotion ? PROMO_STATUS[promotion.status] : null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl"
      title={readOnly ? `Chương trình đã kết thúc — ${promotion.name}` : isEdit ? `Sửa chương trình — ${promotion.name}` : 'Tạo chương trình khuyến mãi'}>
      <div className="space-y-8">
        {status && (
          <p className="flex items-center gap-2 text-[11px] text-[#6B6B6B]">
            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} /> {status.label}
            {promotion.status === 'ACTIVE' && ' · Thay đổi áp dụng ngay trên website'}
          </p>
        )}

        {/* 1. Thông tin */}
        <section>
          <h3 className={section}><span className={num}>1</span>Thông tin chương trình</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className={label} htmlFor={fe.idOf('name')}>Tên chương trình *</label>
              <input {...fe.field('name')} name="name" value={form.name} onChange={onChange} disabled={readOnly} maxLength={80} className={input} placeholder="Black Friday" />
              <FieldError id={fe.errorId('name')}>{fe.errors.name}</FieldError>
            </div>
            <div>
              <label className={label}>Loại</label>
              <Dropdown variant="box" align="left" label="Loại chương trình" value={form.type} disabled={readOnly}
                onChange={(v) => set('type', v)} options={PROMO_TYPES} />
            </div>
            <div className="sm:col-span-3">
              <label className={label}>Chữ chạy trên trang chủ <span className="normal-case text-[#9E9E9E]">— để trống sẽ dùng tên chương trình</span></label>
              <input name="marqueeText" value={form.marqueeText} onChange={onChange} disabled={readOnly} maxLength={160} className={input}
                placeholder={(form.name || 'Black Friday').toUpperCase()} />
            </div>
            <div className="sm:col-span-3">
              <label className={label}>Mô tả ngắn <span className="normal-case text-[#9E9E9E]">— tùy chọn</span></label>
              <textarea name="description" value={form.description} onChange={onChange} disabled={readOnly} maxLength={500} rows={2}
                className={`${input} h-auto py-2 resize-none`} />
            </div>
            <div className="sm:col-span-3">
              <label className={label}>Ảnh banner <span className="normal-case text-[#9E9E9E]">— ảnh ngang, tối thiểu 2400px, tùy chọn</span></label>
              {readOnly
                ? (form.bannerUrl ? <SiteImage src={form.bannerUrl} alt="" width={320} height={120} className="h-24 w-auto object-cover" /> : <p className="text-xs text-[#6B6B6B]">Không có</p>)
                : <div className="max-w-md"><ImageUploader value={form.bannerUrl} onChange={(v) => set('bannerUrl', v)} folder="site" aspect="aspect-[21/9]" /></div>}
            </div>
          </div>
        </section>

        {/* 2. Thời gian */}
        <section>
          <h3 className={section}><span className={num}>2</span>Thời gian <span className="ml-2 normal-case tracking-normal font-normal text-[#9E9E9E]">giờ Việt Nam</span></h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label} htmlFor={fe.idOf('startsAt')}>Bắt đầu *</label>
              <input {...fe.field('startsAt')} type="datetime-local" name="startsAt" value={form.startsAt} onChange={onChange} disabled={readOnly} className={input} />
              <FieldError id={fe.errorId('startsAt')}>{fe.errors.startsAt}</FieldError>
            </div>
            <div>
              <label className={label} htmlFor={fe.idOf('endsAt')}>Kết thúc *</label>
              <input {...fe.field('endsAt')} type="datetime-local" name="endsAt" value={form.endsAt} onChange={onChange} disabled={readOnly} className={input} />
              <FieldError id={fe.errorId('endsAt')}>{fe.errors.endsAt}</FieldError>
            </div>
          </div>
          <p className={hint}>Website tự hiển thị lúc bắt đầu và tự gỡ lúc kết thúc.</p>
        </section>

        {/* 3. Mức giảm */}
        <section>
          <h3 className={section}><span className={num}>3</span>Mức giảm</h3>
          <div className="flex flex-wrap items-end gap-4">
            <div role="radiogroup" aria-label="Kiểu giảm giá" className="inline-flex border border-[#111]">
              {DISCOUNT_TYPES.map((d) => (
                <button key={d.value} type="button" role="radio" aria-checked={form.discountType === d.value} disabled={readOnly}
                  onClick={() => set('discountType', d.value)}
                  className={`h-9 px-4 text-[11px] uppercase tracking-[0.04em] transition-colors border-r border-[#111] last:border-r-0 disabled:cursor-not-allowed ${
                    form.discountType === d.value ? 'bg-[#111] text-white' : 'bg-white text-[#111] hover:bg-[#F5F5F5]'}`}>
                  {d.short}
                </button>
              ))}
            </div>
            {form.discountType !== 'CUSTOM' && (
              <div className="relative w-40">
                <input {...fe.field('discountValue')} type="number" name="discountValue" min={1} step={form.discountType === 'PERCENT' ? 1 : 1000} aria-label="Mức giảm"
                  value={form.discountValue} onChange={onChange} disabled={readOnly} className={`${input} pr-9`}
                  placeholder={form.discountType === 'PERCENT' ? '30' : '100000'} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-[#6B6B6B]">
                  {form.discountType === 'PERCENT' ? '%' : 'đ'}
                </span>
              </div>
            )}
          </div>
          <FieldError id={fe.errorId('discountValue')}>{fe.errors.discountValue}</FieldError>
          <p className={hint}>
            {form.discountType === 'CUSTOM'
              ? 'Chọn mức giảm (5–70%) cho từng sản phẩm ở bảng bên dưới.'
              : 'Tính trên giá gốc, làm tròn tới 1.000đ. Có thể đặt mức giảm riêng cho từng sản phẩm ở bảng bên dưới.'}
          </p>
        </section>

        {/* 4. Sản phẩm */}
        <section>
          <h3 className={section}><span className={num}>4</span>Sản phẩm áp dụng <span className="ml-2 font-normal text-[#9E9E9E]">{items.length}</span></h3>
          <FieldError id={fe.errorId('items')} className="mb-3">{fe.errors.items}</FieldError>

          {!readOnly && (
            <div className="mb-5 border border-[#E5E5E5]">
              <div className="flex flex-wrap items-center gap-3 p-3 border-b border-[#E5E5E5]">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6B6B6B]" strokeWidth={1.5} />
                  <input {...fe.field('items')} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm sản phẩm theo tên…" className={`${input} pl-8`} />
                </div>
                <Dropdown variant="box" align="left" className="w-48" label="Danh mục" value={category} onChange={setCategory}
                  options={[{ value: '', label: 'Tất cả danh mục' }, ...CATEGORIES]} />
                <button type="button" onClick={addAll} disabled={unselected.length === 0}
                  className="h-9 px-4 text-[10px] uppercase tracking-normal border border-[#111] text-[#111] hover:bg-[#F5F5F5] disabled:opacity-30 disabled:cursor-not-allowed">
                  Chọn tất cả ({unselected.length})
                </button>
              </div>
              <div className="max-h-56 overflow-y-auto">
                {searching ? (
                  <p className="p-4 text-center text-[11px] text-[#6B6B6B]">Đang tải…</p>
                ) : results.products.length === 0 ? (
                  <p className="p-4 text-center text-[11px] text-[#6B6B6B]">Không có sản phẩm còn hàng phù hợp</p>
                ) : results.products.map((p) => (
                  <label key={p._id} className="flex items-center gap-3 px-3 py-2 hover:bg-[#FAFAFA] cursor-pointer border-b border-[#F5F5F5] last:border-0">
                    <input type="checkbox" checked={selectedIds.has(p._id)} onChange={() => toggle(p)} className="accent-[#111]" />
                    <SiteImage src={p.images?.[0]} alt="" width={32} height={40} className="w-8 h-10 object-cover bg-[#F5F5F5]" />
                    <span className="flex-1 min-w-0 text-[12px] text-[#111] truncate">{p.name}</span>
                    <span className="text-[11px] text-[#6B6B6B]">{p.category}</span>
                    <span className="w-28 text-right text-[12px] text-[#111]">{formatVND(p.price)}</span>
                    {p.isActive === false && <span className="text-[10px] uppercase text-[#9E9E9E]">Đang ẩn</span>}
                  </label>
                ))}
              </div>
            </div>
          )}

          {conflicts.length > 0 && !readOnly && (
            <div className="mb-5 border border-amber-400 bg-amber-50 p-4">
              <p className="text-[12px] font-medium text-[#111]">
                {conflicts.length} sản phẩm đang thuộc chương trình khác trùng thời gian
              </p>
              <ul className="mt-2 space-y-1 text-[11px] text-[#333] max-h-28 overflow-y-auto">
                {conflicts.map((c) => (
                  <li key={c.productId}>
                    {nameOf(c.productId)} — {c.promotions.map((p) => `${p.name} (${PROMO_STATUS[p.status]?.label || p.status}, ${formatVn(p.startsAt)} → ${formatVn(p.endsAt)})`).join('; ')}
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-1.5">
                <label className="flex items-center gap-2 text-[12px] text-[#111] cursor-pointer">
                  <input type="radio" checked={!takeOver} onChange={() => setTakeOver(false)} className="accent-[#111]" />
                  Giữ ở cả hai — khách được áp <b>giá thấp nhất</b>, không cộng dồn (mặc định)
                </label>
                <label className="flex items-center gap-2 text-[12px] text-[#111] cursor-pointer">
                  <input type="radio" checked={takeOver} onChange={() => setTakeOver(true)} className="accent-[#111]" />
                  Gỡ các sản phẩm này khỏi chương trình cũ khi lưu
                </label>
              </div>
            </div>
          )}

          {items.length > 0 && !readOnly && (
            <div className="mb-3 flex flex-wrap items-center justify-end gap-2 text-[11px] text-[#6B6B6B]">
              <span>Áp cùng mức giảm riêng cho tất cả:</span>
              <Dropdown variant="box" className="w-44" label="Áp mức giảm cho tất cả" placeholder="Chọn mức…" value={null}
                onChange={(v) => setAllPercent(v === 'none' ? '' : v)}
                options={[{ value: 'none', label: form.discountType === 'CUSTOM' ? 'Bỏ chọn' : 'Mức chung' }, ...ITEM_PERCENTS.map((n) => ({ value: String(n), label: `Giảm ${n}%` }))]} />
            </div>
          )}

          {items.length === 0 ? (
            <p className="py-6 text-center text-[11px] uppercase tracking-normal text-[#6B6B6B] border border-dashed border-[#E5E5E5]">Chưa chọn sản phẩm</p>
          ) : (
            <div className="overflow-x-auto border border-[#E5E5E5]">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-[#E5E5E5] text-left">
                    {['Sản phẩm', 'Giá gốc', 'Mức giảm', 'Giá sau giảm (dự kiến)', 'Giảm riêng', ''].map((h) => (
                      <th key={h} className="px-3 py-2 text-[10px] font-medium uppercase tracking-normal text-[#6B6B6B] whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => {
                    const exp = expectedPrice(i, form.discountType, form.discountValue);
                    const pct = percentOff(i.listPrice, exp.final);
                    return (
                      <tr key={i.productId} className="border-b border-[#F5F5F5] last:border-0">
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2 min-w-[180px]">
                            <SiteImage src={i.image} alt="" width={32} height={40} className="w-8 h-10 object-cover bg-[#F5F5F5]" />
                            <div className="min-w-0">
                              <p className="truncate text-[#111]">{i.name}</p>
                              <p className="text-[10px] text-[#9E9E9E]">{i.category}{i.isActive === false ? ' · Đang ẩn (không hiển thị)' : ''}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {formatVND(i.listPrice)}
                          {i.price < i.listPrice && <span className="block text-[10px] text-[#9E9E9E]">đang bán {formatVND(i.price)}</span>}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">{pct > 0 ? `-${pct}%` : '—'}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className={exp.applies ? 'font-medium text-[#111]' : 'text-[#6B6B6B]'}>{formatVND(exp.final)}</span>
                          {exp.reason && <span className="block text-[10px] text-amber-600">{exp.reason}</span>}
                        </td>
                        <td className="px-3 py-2">
                          {(() => {
                            const pct = percentOfCustom(i.listPrice, i.customPrice);
                            // Giá riêng cũ không khớp mức % nào (nhập tay trước đây) → giữ nguyên, hiện thành 1 lựa chọn riêng
                            const legacy = i.customPrice && pct == null;
                            return (
                              <Dropdown variant="box" className="w-36" label={`Mức giảm riêng — ${i.name}`} disabled={readOnly}
                                value={legacy ? 'legacy' : String(pct ?? '')}
                                onChange={(v) => { if (v !== 'legacy') setItemPercent(i.productId, v); }}
                                options={[
                                  { value: '', label: form.discountType === 'CUSTOM' ? 'Chọn %…' : 'Mức chung' },
                                  ...(legacy ? [{ value: 'legacy', label: formatVND(Number(i.customPrice)) }] : []),
                                  ...ITEM_PERCENTS.map((n) => ({ value: String(n), label: `Giảm ${n}%` })),
                                ]} />
                            );
                          })()}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {!readOnly && (
                            <button type="button" onClick={() => removeItem(i.productId)} aria-label={`Bỏ ${i.name}`} className="p-1 text-[#6B6B6B] hover:text-[#111]">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Thao tác */}
        <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-[#E5E5E5]">
          <button type="button" onClick={onClose} className="h-10 px-6 text-[11px] uppercase tracking-normal text-[#6B6B6B] hover:text-[#111]">
            {readOnly ? 'Đóng' : 'Hủy'}
          </button>
          {!readOnly && (
            <button type="button" onClick={() => submit(false)} disabled={saving}
              className="h-10 px-6 text-[11px] uppercase tracking-normal border border-[#111] text-[#111] hover:bg-[#F5F5F5] disabled:opacity-40">
              {isDraft ? 'Lưu bản nháp' : 'Lưu thay đổi'}
            </button>
          )}
          {!readOnly && isDraft && (
            <button type="button" onClick={() => submit(true)} disabled={saving}
              className="h-10 px-6 text-[11px] uppercase tracking-normal bg-[#111] text-white hover:bg-[#333] disabled:opacity-40">
              Lưu & công khai
            </button>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const run = confirm.run; setConfirm(null); run(); }}
      />
    </Modal>
  );
}
