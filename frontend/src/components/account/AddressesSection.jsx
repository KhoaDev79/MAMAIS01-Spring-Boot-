"use client";
import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { MapPin, Plus, Pencil, Trash2 } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import { Card, SectionHeader } from './AccountShell';
import Sheet, { SheetButton } from './Sheet';

const MAX_ADDRESSES = 20;
const GEO = 'https://provinces.open-api.vn/api';
const EMPTY = { fullName: '', phone: '', street: '', province: '', district: '', ward: '', isDefault: false };

const inputCls = 'w-full h-12 rounded-xl border border-[#E5E5E5] px-4 text-sm text-[#111] outline-none focus:border-[#111] transition-colors bg-white disabled:bg-[#FAFAFA] disabled:text-[#9E9E9E]';
const labelCls = 'block text-[13px] font-medium text-[#111] mb-1.5';

const fullAddress = (a) => [a.street, a.ward, a.district, a.province].filter(Boolean).join(', ');
const PHONE_RE = /^0[35789]\d{8}$/;
const normPhone = (v) => v.replace(/[\s.-]/g, '').replace(/^\+84/, '0');

/** Chọn Tỉnh → Quận → Phường (dùng cùng nguồn dữ liệu hành chính với trang thanh toán). Lưu theo TÊN như trước đây. */
function useGeo(initial) {
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [wards, setWards] = useState([]);
  const [geoError, setGeoError] = useState(false);

  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const { data: ps } = await axios.get(`${GEO}/p/`);
        if (ignore) return;
        setProvinces(ps);
        // Sửa địa chỉ cũ: nạp sẵn danh sách quận / phường theo tên đã lưu
        const p = ps.find((x) => x.name === initial.province);
        if (!p) return;
        const { data: pd } = await axios.get(`${GEO}/p/${p.code}?depth=2`);
        if (ignore) return;
        setDistricts(pd.districts || []);
        const d = pd.districts?.find((x) => x.name === initial.district);
        if (!d) return;
        const { data: dd } = await axios.get(`${GEO}/d/${d.code}?depth=2`);
        if (!ignore) setWards(dd.wards || []);
      } catch {
        if (!ignore) setGeoError(true);
      }
    })();
    return () => { ignore = true; };
  }, [initial.province, initial.district]);

  const pickProvince = async (name) => {
    setDistricts([]); setWards([]);
    const p = provinces.find((x) => x.name === name);
    if (!p) return;
    try { setDistricts((await axios.get(`${GEO}/p/${p.code}?depth=2`)).data.districts || []); } catch { setGeoError(true); }
  };
  const pickDistrict = async (name) => {
    setWards([]);
    const d = districts.find((x) => x.name === name);
    if (!d) return;
    try { setWards((await axios.get(`${GEO}/d/${d.code}?depth=2`)).data.wards || []); } catch { setGeoError(true); }
  };

  return { provinces, districts, wards, geoError, pickProvince, pickDistrict };
}

function AddressSheet({ initial, isNew, forceDefault, onClose, onSave }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const geo = useGeo(initial);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const errors = {
    fullName: form.fullName.trim().length < 2 ? 'Nhập họ tên người nhận' : '',
    phone: PHONE_RE.test(normPhone(form.phone)) ? '' : 'Số điện thoại không hợp lệ',
    street: form.street.trim() ? '' : 'Nhập số nhà, tên đường',
    province: form.province ? '' : 'Chọn tỉnh / thành phố',
    district: form.district ? '' : 'Chọn quận / huyện',
    ward: form.ward ? '' : 'Chọn phường / xã',
  };
  const valid = Object.values(errors).every((e) => !e);
  const err = (k) => touched && errors[k] && <p className="mt-1 text-xs text-[#DC2626]">{errors[k]}</p>;

  const submit = async (e) => {
    e?.preventDefault();
    setTouched(true);
    if (!valid || saving) return;
    setSaving(true);
    const ok = await onSave({
      ...form,
      fullName: form.fullName.replace(/\s+/g, ' ').trim(),
      phone: normPhone(form.phone),
      street: form.street.trim(),
      isDefault: forceDefault || form.isDefault,
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? 'Thêm địa chỉ mới' : 'Sửa địa chỉ'}
      footer={<>
        <SheetButton variant="secondary" onClick={onClose}>Hủy</SheetButton>
        <SheetButton onClick={submit} disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu địa chỉ'}</SheetButton>
      </>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls} htmlFor="ad-name">Họ tên người nhận</label>
            <input id="ad-name" className={inputCls} value={form.fullName} onChange={set('fullName')} maxLength={100} autoComplete="name" />
            {err('fullName')}
          </div>
          <div>
            <label className={labelCls} htmlFor="ad-phone">Số điện thoại</label>
            <input id="ad-phone" className={inputCls} value={form.phone} onChange={set('phone')} inputMode="tel" maxLength={16} autoComplete="tel" />
            {err('phone')}
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="ad-province">Tỉnh / Thành phố</label>
          <select id="ad-province" className={inputCls} value={form.province}
            onChange={(e) => { setForm((f) => ({ ...f, province: e.target.value, district: '', ward: '' })); geo.pickProvince(e.target.value); }}>
            <option value="">Chọn tỉnh / thành phố</option>
            {geo.provinces.map((p) => <option key={p.code} value={p.name}>{p.name}</option>)}
          </select>
          {err('province')}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="ad-district">Quận / Huyện</label>
            <select id="ad-district" className={inputCls} value={form.district} disabled={!geo.districts.length}
              onChange={(e) => { setForm((f) => ({ ...f, district: e.target.value, ward: '' })); geo.pickDistrict(e.target.value); }}>
              <option value="">{form.district && !geo.districts.length ? form.district : 'Chọn quận / huyện'}</option>
              {geo.districts.map((d) => <option key={d.code} value={d.name}>{d.name}</option>)}
            </select>
            {err('district')}
          </div>
          <div>
            <label className={labelCls} htmlFor="ad-ward">Phường / Xã</label>
            <select id="ad-ward" className={inputCls} value={form.ward} disabled={!geo.wards.length} onChange={set('ward')}>
              <option value="">{form.ward && !geo.wards.length ? form.ward : 'Chọn phường / xã'}</option>
              {geo.wards.map((w) => <option key={w.code} value={w.name}>{w.name}</option>)}
            </select>
            {err('ward')}
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="ad-street">Số nhà, tên đường</label>
          <input id="ad-street" className={inputCls} value={form.street} onChange={set('street')} maxLength={255} autoComplete="street-address" placeholder="VD: 12 Nguyễn Văn Bảo" />
          {err('street')}
        </div>
        {geo.geoError && <p className="text-xs text-[#DC2626]">Không tải được danh sách tỉnh / quận. Vui lòng kiểm tra mạng rồi mở lại.</p>}
        {!forceDefault && (
          <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-[#111]">
            <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))} className="h-4 w-4 accent-[#111]" />
            Đặt làm địa chỉ mặc định
          </label>
        )}
      </form>
    </Sheet>
  );
}

export default function AddressesSection() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const addresses = user?.addresses || [];
  const [editing, setEditing] = useState(null); // { index | null, data }
  const [removing, setRemoving] = useState(null);
  const close = useCallback(() => { setEditing(null); setRemoving(null); }, []);

  useEffect(() => { document.title = 'Địa chỉ đã lưu — MAMAIS01'; }, []);

  // Gửi CẢ danh sách (API thay toàn bộ). Luôn đúng 1 địa chỉ mặc định (nếu còn địa chỉ).
  const persist = async (list, message) => {
    let next = list;
    const def = next.findIndex((a) => a.isDefault);
    // Chỉ gửi đúng các trường của địa chỉ (bỏ trường thừa như "default" mà API trả kèm)
    next = next.map((a, i) => ({
      fullName: a.fullName, phone: a.phone, street: a.street, ward: a.ward, district: a.district, province: a.province,
      isDefault: def === -1 ? i === 0 : i === def,
    }));
    const res = await updateProfile({ addresses: next });
    if (res.success) toast.success(message);
    else toast.error(res.message);
    return res.success;
  };

  const saveAddress = (data) => {
    const idx = editing.index;
    let list = idx == null ? [...addresses, data] : addresses.map((a, i) => (i === idx ? data : a));
    if (data.isDefault) {
      const target = idx == null ? list.length - 1 : idx;
      list = list.map((a, i) => ({ ...a, isDefault: i === target }));
    }
    return persist(list, idx == null ? 'Đã thêm địa chỉ' : 'Đã cập nhật địa chỉ');
  };

  const setDefault = (idx) => persist(addresses.map((a, i) => ({ ...a, isDefault: i === idx })), 'Đã đặt làm địa chỉ mặc định');
  const remove = async () => {
    const idx = removing;
    const ok = await persist(addresses.filter((_, i) => i !== idx), 'Đã xóa địa chỉ');
    if (ok) setRemoving(null);
  };

  const sorted = addresses.map((a, i) => ({ a, i })).sort((x, y) => Number(y.a.isDefault) - Number(x.a.isDefault));
  const canAdd = addresses.length < MAX_ADDRESSES;
  const openNew = () => setEditing({ index: null, data: { ...EMPTY, fullName: user?.name || '', phone: user?.phone || '' } });

  return (
    <div>
      <SectionHeader
        title="Địa chỉ đã lưu"
       
        action={addresses.length > 0 && canAdd && (
          <button type="button" onClick={openNew}
            className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#111] text-white text-[13px] font-semibold hover:bg-[#333] transition-colors">
            <Plus size={16} strokeWidth={2} /> Thêm địa chỉ
          </button>
        )}
      />

      {addresses.length === 0 ? (
        <Card className="px-6 py-14 text-center">
          <div className="mx-auto h-20 w-20 rounded-full bg-[#F5F5F5] flex items-center justify-center">
            <MapPin size={32} strokeWidth={1.25} className="text-[#9E9E9E]" />
          </div>
          <p className="mt-5 text-[15px] font-medium text-[#111]">Bạn chưa lưu địa chỉ nào</p>
          <p className="mt-1 text-[13px] text-[#6B6B6B]">Lưu địa chỉ để thanh toán nhanh hơn ở lần mua sau</p>
          <button type="button" onClick={openNew} className="mt-6 inline-flex items-center gap-1.5 h-11 px-6 rounded-full bg-[#111] text-white text-[13px] font-semibold hover:bg-[#333]">
            <Plus size={16} strokeWidth={2} /> Thêm địa chỉ
          </button>
        </Card>
      ) : (
        <div className="space-y-3">
          {sorted.map(({ a, i }) => (
            <Card key={i} className={`p-5 ${a.isDefault ? 'border-[#111]' : ''}`}>
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-sm font-semibold text-[#111]">{a.fullName}</p>
                    <span className="text-[#D4D4D4]">|</span>
                    <p className="text-sm text-[#6B6B6B]">{a.phone}</p>
                    {a.isDefault && (
                      <span className="ml-1 h-6 px-2 rounded-full bg-[#111] text-white text-[11px] font-semibold leading-6">Mặc định</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#6B6B6B]">{fullAddress(a)}</p>
                </div>
                <div className="flex shrink-0 -mr-2 -mt-2">
                  <button type="button" onClick={() => setEditing({ index: i, data: { ...EMPTY, ...a } })} aria-label="Sửa địa chỉ"
                    className="h-10 w-10 rounded-full flex items-center justify-center text-[#6B6B6B] hover:bg-[#F5F5F5] hover:text-[#111]">
                    <Pencil size={16} strokeWidth={1.5} />
                  </button>
                  <button type="button" onClick={() => setRemoving(i)} aria-label="Xóa địa chỉ"
                    className="h-10 w-10 rounded-full flex items-center justify-center text-[#6B6B6B] hover:bg-[#FDEEEE] hover:text-[#DC2626]">
                    <Trash2 size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
              {!a.isDefault && (
                <button type="button" onClick={() => setDefault(i)} className="mt-3 h-9 px-3.5 rounded-full border border-[#D4D4D4] text-[13px] text-[#111] hover:border-[#111] transition-colors">
                  Đặt làm mặc định
                </button>
              )}
            </Card>
          ))}
          {canAdd ? (
            <button type="button" onClick={openNew}
              className="sm:hidden w-full h-12 rounded-xl border border-dashed border-[#BDBDBD] text-sm font-medium text-[#111] inline-flex items-center justify-center gap-1.5">
              <Plus size={16} strokeWidth={2} /> Thêm địa chỉ mới
            </button>
          ) : (
            <p className="text-xs text-[#6B6B6B] px-1">Đã đạt tối đa {MAX_ADDRESSES} địa chỉ. Xóa bớt để thêm mới.</p>
          )}
        </div>
      )}

      {editing && (
        <AddressSheet
          initial={editing.data}
          isNew={editing.index == null}
          forceDefault={addresses.length === 0}
          onClose={close}
          onSave={saveAddress}
        />
      )}
      <Sheet
        open={removing != null}
        onClose={close}
        title="Xóa địa chỉ này?"
        description={removing != null && addresses[removing] ? fullAddress(addresses[removing]) : ''}
        footer={<>
          <SheetButton variant="secondary" onClick={close}>Hủy</SheetButton>
          <SheetButton variant="danger" onClick={remove}>Xóa</SheetButton>
        </>}
      />
    </div>
  );
}
