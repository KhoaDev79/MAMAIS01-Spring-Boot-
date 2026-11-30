"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { MapPin, Plus, Pencil, Trash2 } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import { Card, SectionHeader } from './AccountShell';
import Sheet, { SheetButton } from './Sheet';
import SearchSelect from '@/components/ui/SearchSelect';
import { useVnProvinces, findProvince, wardsOf, isCurrentAddress } from '@/lib/vnAddress';
import FieldError from '@/components/ui/FieldError';
import { focusInvalid } from '@/utils/fieldErrors';

const MAX_ADDRESSES = 20;
const EMPTY = { fullName: '', phone: '', street: '', province: '', district: '', ward: '', isDefault: false };

const inputCls = 'w-full h-12 rounded-xl border border-[#E5E5E5] px-4 text-sm text-[#111] outline-none focus:border-[#111] transition-colors bg-white disabled:bg-[#FAFAFA] disabled:text-[#9E9E9E]';
const labelCls = 'block text-[12px] sm:text-[13px] font-medium text-[#111] mb-1.5';

const fullAddress = (a) => [a.street, a.ward, a.district, a.province].filter(Boolean).join(', ');
const PHONE_RE = /^0[35789]\d{8}$/;
const normPhone = (v) => v.replace(/[\s.-]/g, '').replace(/^\+84/, '0');

function AddressSheet({ initial, isNew, forceDefault, onClose, onSave }) {
  const { t } = useT();
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  // Đơn vị hành chính mới (34 tỉnh, bỏ cấp huyện). Địa chỉ cũ theo 63 tỉnh → phải chọn lại tỉnh / phường.
  const provinces = useVnProvinces();
  const selectedProvince = findProvince(provinces, form.province);
  const wardOptions = wardsOf(selectedProvince);
  const provinceValue = selectedProvince ? form.province : '';
  const wardValue = wardOptions.includes(form.ward) ? form.ward : '';
  const outdated = !isNew && provinces.length > 0 && !!initial.province && !isCurrentAddress(provinces, initial.province, initial.ward);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Thứ tự = thứ tự ô trên form (focus ô lỗi đầu tiên)
  const errors = {
    fullName: form.fullName.trim().length < 2 ? t('account.addr.errName') : '',
    phone: PHONE_RE.test(normPhone(form.phone)) ? '' : t('account.addr.errPhone'),
    province: provinceValue ? '' : t('account.addr.chooseProvince'),
    ward: wardValue ? '' : t('account.addr.chooseWard'),
    street: form.street.trim() ? '' : t('account.addr.errStreet'),
  };
  const IDS = { fullName: 'ad-name', phone: 'ad-phone', province: 'ad-province', ward: 'ad-ward', street: 'ad-street' };
  const valid = Object.values(errors).every((e) => !e);
  const bad = (k) => touched && !!errors[k];
  // gắn lên ô: khung đỏ + trình đọc màn hình đọc lỗi
  const aria = (k) => ({ 'aria-invalid': bad(k) || undefined, 'aria-describedby': bad(k) ? `${IDS[k]}-error` : undefined });
  const err = (k) => <FieldError id={`${IDS[k]}-error`}>{bad(k) ? errors[k] : ''}</FieldError>;

  const submit = async (e) => {
    e?.preventDefault();
    setTouched(true);
    if (!valid) {
      const first = Object.keys(errors).find((k) => errors[k]);
      // ô phường bị khóa khi chưa chọn tỉnh → focus ô tỉnh
      requestAnimationFrame(() => focusInvalid(first === 'ward' && !selectedProvince ? IDS.province : IDS[first]));
      return;
    }
    if (saving) return;
    setSaving(true);
    const ok = await onSave({
      ...form,
      fullName: form.fullName.replace(/\s+/g, ' ').trim(),
      phone: normPhone(form.phone),
      street: form.street.trim(),
      district: '', // không còn cấp quận / huyện (sáp nhập 01/07/2025)
      isDefault: forceDefault || form.isDefault,
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? t('account.addr.addNew') : t('account.addr.edit')}
      footer={<>
        <SheetButton variant="secondary" onClick={onClose}>{t('account.cancel')}</SheetButton>
        <SheetButton onClick={submit} disabled={saving}>{saving ? t('account.saving') : t('account.addr.save')}</SheetButton>
      </>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls} htmlFor="ad-name">{t('account.addr.name')}</label>
            <input id="ad-name" {...aria('fullName')} className={inputCls} value={form.fullName} onChange={set('fullName')} maxLength={100} autoComplete="name" />
            {err('fullName')}
          </div>
          <div>
            <label className={labelCls} htmlFor="ad-phone">{t('account.addr.phone')}</label>
            <input id="ad-phone" {...aria('phone')} className={inputCls} value={form.phone} onChange={set('phone')} inputMode="tel" maxLength={16} autoComplete="tel" />
            {err('phone')}
          </div>
        </div>
        {outdated && !wardValue && (
          <p className="rounded-xl bg-[#FEF6E7] px-3.5 py-3 text-[12px] sm:text-[13px] text-[#92400E]">
            {t('account.addr.outdated')}
          </p>
        )}
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="ad-province">{t('account.addr.province')}</label>
            <SearchSelect id="ad-province" {...aria('province')} className={inputCls} chevronClassName="right-4" value={provinceValue}
              options={provinces.map((p) => p.n)} emptyText={t('account.addr.noMatch')}
              placeholder={provinces.length ? t('account.addr.chooseProvince') : t('account.addr.loading')}
              onChange={(province) => setForm((f) => (f.province === province ? f : { ...f, province, district: '', ward: '' }))} />
            {err('province')}
          </div>
          <div>
            <label className={labelCls} htmlFor="ad-ward">{t('account.addr.ward')}</label>
            <SearchSelect id="ad-ward" {...aria('ward')} className={inputCls} chevronClassName="right-4" value={wardValue} disabled={!selectedProvince}
              options={wardOptions} emptyText={t('account.addr.noMatch')} placeholder={t('account.addr.chooseWard')}
              onChange={(ward) => setForm((f) => ({ ...f, ward, district: '' }))} />
            {err('ward')}
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="ad-street">{t('account.addr.street')}</label>
          <input id="ad-street" {...aria('street')} className={inputCls} value={form.street} onChange={set('street')} maxLength={255} autoComplete="street-address" placeholder={t('account.addr.streetPh')} />
          {err('street')}
        </div>
        {!forceDefault && (
          <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-[12px] sm:text-sm text-[#111]">
            <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))} className="h-4 w-4 accent-[#111]" />
            {t('account.addr.makeDefault')}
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
  const { t } = useT();
  const close = useCallback(() => { setEditing(null); setRemoving(null); }, []);

  useEffect(() => { document.title = `${t('meta.addresses')} — MAMAÉ Atelier`; }, [t]);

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
    return persist(list, idx == null ? t('account.addr.added') : t('account.addr.updated'));
  };

  const setDefault = (idx) => persist(addresses.map((a, i) => ({ ...a, isDefault: i === idx })), t('account.addr.defaulted'));
  const remove = async () => {
    const idx = removing;
    const ok = await persist(addresses.filter((_, i) => i !== idx), t('account.addr.removed'));
    if (ok) setRemoving(null);
  };

  const sorted = addresses.map((a, i) => ({ a, i })).sort((x, y) => Number(y.a.isDefault) - Number(x.a.isDefault));
  const canAdd = addresses.length < MAX_ADDRESSES;
  const openNew = () => setEditing({ index: null, data: { ...EMPTY, fullName: user?.name || '', phone: user?.phone || '' } });

  return (
    <div>
      <SectionHeader
        title={t('account.addr.title')}
       
        action={addresses.length > 0 && canAdd && (
          <button type="button" onClick={openNew}
            className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#111] text-white text-[12px] sm:text-[13px] font-semibold hover:bg-[#333] transition-colors">
            <Plus size={16} strokeWidth={2} /> {t('account.addr.add')}
          </button>
        )}
      />

      {addresses.length === 0 ? (
        <Card className="px-6 py-14 text-center">
          <div className="mx-auto h-20 w-20 rounded-full bg-[#F5F5F5] flex items-center justify-center">
            <MapPin size={32} strokeWidth={1.25} className="text-[#9E9E9E]" />
          </div>
          <p className="mt-5 text-[12px] sm:text-[15px] font-medium text-[#111]">{t('account.addr.emptyTitle')}</p>
          <p className="mt-1 text-[12px] sm:text-[13px] text-[#6B6B6B]">{t('account.addr.emptyText')}</p>
          <button type="button" onClick={openNew} className="mt-6 inline-flex items-center gap-1.5 h-11 px-6 rounded-full bg-[#111] text-white text-[12px] sm:text-[13px] font-semibold hover:bg-[#333]">
            <Plus size={16} strokeWidth={2} /> {t('account.addr.add')}
          </button>
        </Card>
      ) : (
        <div className="space-y-3">
          {sorted.map(({ a, i }) => (
            <Card key={i} className={`p-5 ${a.isDefault ? 'border-[#111]' : ''}`}>
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-[12px] sm:text-sm font-semibold text-[#111]">{a.fullName}</p>
                    <span className="text-[#D4D4D4]">|</span>
                    <p className="text-[12px] sm:text-sm text-[#6B6B6B]">{a.phone}</p>
                    {a.isDefault && (
                      <span className="ml-1 h-6 px-2 rounded-full bg-[#111] text-white text-[11px] font-semibold leading-6">{t('account.addr.default')}</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[12px] sm:text-[13px] leading-relaxed text-[#6B6B6B]">{fullAddress(a)}</p>
                </div>
                <div className="flex shrink-0 -mr-2 -mt-2">
                  <button type="button" onClick={() => setEditing({ index: i, data: { ...EMPTY, ...a } })} aria-label={t('account.addr.edit')}
                    className="h-10 w-10 rounded-full flex items-center justify-center text-[#6B6B6B] hover:bg-[#F5F5F5] hover:text-[#111]">
                    <Pencil size={16} strokeWidth={1.5} />
                  </button>
                  <button type="button" onClick={() => setRemoving(i)} aria-label={t('account.addr.remove')}
                    className="h-10 w-10 rounded-full flex items-center justify-center text-[#6B6B6B] hover:bg-[#FDEEEE] hover:text-[#DC2626]">
                    <Trash2 size={16} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
              {!a.isDefault && (
                <button type="button" onClick={() => setDefault(i)} className="mt-3 h-9 px-3.5 rounded-full border border-[#D4D4D4] text-[12px] sm:text-[13px] text-[#111] hover:border-[#111] transition-colors">
                  {t('account.addr.setDefault')}
                </button>
              )}
            </Card>
          ))}
          {canAdd ? (
            <button type="button" onClick={openNew}
              className="sm:hidden w-full h-12 rounded-xl border border-dashed border-[#BDBDBD] text-[12px] sm:text-sm font-medium text-[#111] inline-flex items-center justify-center gap-1.5">
              <Plus size={16} strokeWidth={2} /> {t('account.addr.addNew')}
            </button>
          ) : (
            <p className="text-xs text-[#6B6B6B] px-1">{t('account.addr.max', { n: MAX_ADDRESSES })}</p>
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
        title={t('account.addr.removeQ')}
        description={removing != null && addresses[removing] ? fullAddress(addresses[removing]) : ''}
        footer={<>
          <SheetButton variant="secondary" onClick={close}>{t('account.cancel')}</SheetButton>
          <SheetButton variant="danger" onClick={remove}>{t('account.addr.remove')}</SheetButton>
        </>}
      />
    </div>
  );
}
