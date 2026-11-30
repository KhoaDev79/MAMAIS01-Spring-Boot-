"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronRight, Lock, Info } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import { getMeAPI } from '@/api/authApi';
import { Card, SectionHeader } from './AccountShell';
import Sheet, { SheetButton } from './Sheet';
import { GENDER_OPTIONS } from './accountConfig';
import FieldError from '@/components/ui/FieldError';
import { focusInvalid } from '@/utils/fieldErrors';

/* ─── Quy tắc kiểm tra (server kiểm tra lại, đây chỉ để báo lỗi sớm) ─── */
const NAME_RE = /^[\p{L}][\p{L}\s.'-]*$/u;
const normalizeName = (v) => v.replace(/\s+/g, ' ').trim();
const nameError = (v) => {
  const n = normalizeName(v);
  if (n.length < 2) return 'account.profile.err.nameMin';
  if (n.length > 100) return 'account.profile.err.nameMax';
  if (!NAME_RE.test(n)) return 'account.profile.err.nameChars';
  return '';
};

const normalizePhone = (v) => {
  let d = v.replace(/[\s.-]/g, '');
  if (d.startsWith('+84')) d = `0${d.slice(3)}`;
  else if (d.startsWith('84') && d.length === 11) d = `0${d.slice(2)}`;
  return d;
};
const phoneError = (v) => (/^0[35789]\d{8}$/.test(normalizePhone(v)) ? '' : 'account.profile.err.phone');
const formatPhone = (p) => (p && /^\d{10}$/.test(p) ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p);

// "2005-09-07" → "07/09/2005" (đọc trực tiếp chuỗi, không qua Date để khỏi lệch múi giờ)
const formatBirth = (s) => (s ? s.split('-').reverse().join('/') : '');

/** Giờ Việt Nam hôm nay → [năm, tháng, ngày] (khớp quy tắc tuổi ở server). */
const vnToday = () => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()).split('-').map(Number);
  return { y, m, d };
};
const birthError = ({ d, m, y }) => {
  if (!d || !m || !y) return 'account.profile.err.birthAll';
  const t = vnToday();
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCDate() !== d) return 'account.profile.err.birthInvalid';
  const age = t.y - y - (t.m < m || (t.m === m && t.d < d) ? 1 : 0);
  if (date > new Date(Date.UTC(t.y, t.m - 1, t.d))) return 'account.profile.err.birthFuture';
  if (age < 13) return 'account.profile.err.birthAge';
  if (y < 1900) return 'account.profile.err.birthYear';
  return '';
};
const pad = (n) => String(n).padStart(2, '0');

/* ─── Dòng thông tin ─── */
function InfoRow({ label, value, locked, onClick, last }) {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-5 min-h-[64px] text-left transition-colors hover:bg-[#FAFAFA] focus-visible:bg-[#FAFAFA] outline-none ${last ? '' : 'border-b border-[#EFEFEF]'}`}
    >
      <span className="text-[12px] sm:text-sm text-[#111] shrink-0">{label}</span>
      <span className={`ml-auto min-w-0 truncate text-[12px] sm:text-sm text-right ${value ? 'text-[#6B6B6B]' : 'text-[#BDBDBD] italic'}`}>
        {value || t('account.notSet')}
      </span>
      {locked
        ? <Lock size={16} strokeWidth={1.5} className="text-[#9E9E9E] shrink-0" aria-label={t('account.locked')} />
        : <ChevronRight size={18} strokeWidth={1.5} className="text-[#BDBDBD] shrink-0" />}
    </button>
  );
}

const inputCls = 'w-full h-12 rounded-xl border border-[#E5E5E5] px-4 text-sm text-[#111] outline-none focus:border-[#111] transition-colors';
const selectCls = `${inputCls} appearance-none bg-white bg-no-repeat pr-9 bg-[length:16px] bg-[right_12px_center] bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236B6B6B' stroke-width='1.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")]`;

/* ─── Các hộp sửa ─── */
function EditSheet({ field, user, onClose, save }) {
  const { t } = useT();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState(user?.gender || '');
  const [birth, setBirth] = useState({ d: 0, m: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);

  let error = '';
  let changed = false;
  let payload = null;
  if (field === 'name') {
    error = nameError(name);
    changed = normalizeName(name) !== (user?.name || '');
    payload = { name: normalizeName(name) };
  } else if (field === 'phone') {
    error = phoneError(phone);
    changed = true; // để trống mà bấm Lưu → báo lỗi ngay dưới ô (thay vì nút bị khóa không rõ lý do)
    payload = { phone: normalizePhone(phone) };
  } else if (field === 'gender') {
    changed = !!gender && gender !== user?.gender;
    payload = { gender };
  } else if (field === 'birthDate') {
    error = birthError(birth);
    changed = true;
    payload = { birthDate: `${birth.y}-${pad(birth.m)}-${pad(birth.d)}` };
  }

  // Ngày sinh: báo lỗi khi đã chọn đủ 3 ô hoặc bấm Lưu; ô chữ: báo sau khi rời ô hoặc bấm Lưu
  const showError = !!error && (field === 'birthDate' ? touched || !!(birth.d && birth.m && birth.y) : touched);
  const errorId = `profile-${field}-error`;
  const invalid = showError ? { 'aria-invalid': true, 'aria-describedby': errorId } : {};
  // ngày sinh: ô chưa chọn → chỉ tô đỏ ô đó; chọn đủ mà sai (tuổi, ngày không có) → tô cả 3
  const birthInvalid = (k) => (showError && (!birth[k] || (birth.d && birth.m && birth.y)) ? invalid : {});

  const submit = async (e) => {
    e?.preventDefault();
    setTouched(true);
    if (error) {
      // đưa khách tới ô sai: ô chữ, hoặc ô ngày / tháng / năm đầu tiên còn trống
      const target = field === 'birthDate' ? `profile-birth-${['d', 'm', 'y'].find((k) => !birth[k]) || 'd'}` : `profile-${field}`;
      requestAnimationFrame(() => focusInvalid(target));
      return;
    }
    if (!changed || saving) return;
    setSaving(true);
    const ok = await save(payload);
    setSaving(false);
    if (ok) onClose();
  };

  const meta = {
    name: { title: t('account.profile.name'), desc: t('account.profile.nameDesc') },
    phone: { title: t('account.profile.addPhone'), desc: t('account.profile.phoneDesc') },
    gender: { title: t('account.profile.gender'), desc: null },
    birthDate: { title: t('account.profile.birth'), desc: t('account.profile.birthDesc') },
  }[field];

  const today = vnToday();
  const years = Array.from({ length: today.y - 13 - 1900 + 1 }, (_, i) => today.y - 13 - i);

  return (
    <Sheet
      open
      onClose={onClose}
      title={meta.title}
      description={meta.desc}
      footer={<>
        <SheetButton variant="secondary" onClick={onClose}>{t('account.cancel')}</SheetButton>
        <SheetButton onClick={submit} disabled={!changed || saving}>{saving ? t('account.saving') : t('account.save')}</SheetButton>
      </>}
    >
      <form onSubmit={submit} noValidate>
        {field === 'name' && (
          <input id="profile-name" {...invalid} autoFocus className={inputCls} value={name} maxLength={100} autoComplete="name"
            onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} aria-label={t('account.profile.name')} />
        )}
        {field === 'phone' && (
          <input id="profile-phone" {...invalid} autoFocus className={inputCls} value={phone} inputMode="tel" autoComplete="tel" placeholder={t('account.profile.phonePh')} maxLength={16}
            onChange={(e) => setPhone(e.target.value)} onBlur={() => setTouched(true)} aria-label={t('account.profile.phone')} />
        )}
        {field === 'gender' && (
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t('account.profile.gender')}>
            {GENDER_OPTIONS.map((g) => (
              <button
                key={g.value}
                type="button"
                role="radio"
                aria-checked={gender === g.value}
                onClick={() => setGender(g.value)}
                className={`h-12 rounded-xl border text-[12px] sm:text-sm transition-colors ${gender === g.value ? 'border-[#111] bg-[#111] text-white font-medium' : 'border-[#E5E5E5] text-[#111] hover:border-[#BDBDBD]'}`}
              >
                {t(`account.gender.${g.value}`)}
              </button>
            ))}
          </div>
        )}
        {field === 'birthDate' && (
          <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-2">
            <select id="profile-birth-d" {...birthInvalid('d')} className={selectCls} value={birth.d} onChange={(e) => setBirth({ ...birth, d: +e.target.value })} aria-label={t('account.profile.day')}>
              <option value={0}>{t('account.profile.day')}</option>
              {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{pad(i + 1)}</option>)}
            </select>
            <select id="profile-birth-m" {...birthInvalid('m')} className={selectCls} value={birth.m} onChange={(e) => setBirth({ ...birth, m: +e.target.value })} aria-label={t('account.profile.month')}>
              <option value={0}>{t('account.profile.month')}</option>
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{t('account.profile.monthOpt', { m: pad(i + 1) })}</option>)}
            </select>
            <select id="profile-birth-y" {...birthInvalid('y')} className={selectCls} value={birth.y} onChange={(e) => setBirth({ ...birth, y: +e.target.value })} aria-label={t('account.profile.year')}>
              <option value={0}>{t('account.profile.year')}</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        )}
        <div className="min-h-[24px]">
          <FieldError id={errorId}>{showError ? t(error) : ''}</FieldError>
        </div>
        {field === 'birthDate' && (
          <div className="flex gap-2 rounded-xl bg-[#FFF8E6] px-3.5 py-3 text-[12px] sm:text-[13px] text-[#7A5B00]">
            <Info size={16} strokeWidth={1.5} className="shrink-0 mt-0.5" />
            {t('account.profile.birthWarn')}
          </div>
        )}
      </form>
    </Sheet>
  );
}

function LockedSheet({ info, onClose }) {
  const { t } = useT();
  return (
    <Sheet
      open
      onClose={onClose}
      title={info.title}
      footer={<SheetButton onClick={onClose}>{t('account.gotIt')}</SheetButton>}
    >
      {info.value && <p className="rounded-xl border border-[#EDEDED] bg-white px-4 py-3 text-[12px] sm:text-sm text-[#111] break-all">{info.value}</p>}
      <p className="mt-3 text-[12px] sm:text-[13px] leading-relaxed text-[#6B6B6B]">{info.message}</p>
    </Sheet>
  );
}

/** Thông tin cá nhân (spec 7.1): danh sách dòng, bấm dòng nào sửa riêng dòng đó. */
export default function ProfileSection() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const { t } = useT();
  const [editing, setEditing] = useState(null);
  const [locked, setLocked] = useState(null);
  const close = useCallback(() => { setEditing(null); setLocked(null); }, []);

  // Lấy bản mới nhất (ngày sinh / giới tính mới thêm ở 9.1, hoặc vừa được admin cập nhật). Lỗi mạng thì giữ bản đang có.
  useEffect(() => {
    getMeAPI().then(({ data }) => { if (data?.user) useAuthStore.setState({ user: data.user }); }).catch(() => {});
  }, []);

  const save = async (payload) => {
    const res = await updateProfile(payload);
    if (res.success) toast.success(t('account.updated'));
    else toast.error(res.message);
    return res.success;
  };

  const genderLabel = GENDER_OPTIONS.some((g) => g.value === user?.gender) ? t(`account.gender.${user.gender}`) : undefined;
  const google = user?.authProvider === 'google';

  return (
    <div>
      <SectionHeader title={t('account.profile.title')} />

      <Card className="overflow-hidden">
        <InfoRow label={t('account.profile.name')} value={user?.name} onClick={() => setEditing('name')} />
        <InfoRow
          label={t('account.profile.birth')}
          value={formatBirth(user?.birthDate)}
          locked={!!user?.birthDate}
          onClick={() => (user?.birthDate
            ? setLocked({ title: t('account.profile.birth'), value: formatBirth(user.birthDate), message: t('account.profile.birthLocked') })
            : setEditing('birthDate'))}
        />
        <InfoRow label={t('account.profile.gender')} value={genderLabel} onClick={() => setEditing('gender')} />
        <InfoRow
          label={t('account.profile.phone')}
          value={formatPhone(user?.phone)}
          locked={!!user?.phone}
          onClick={() => (user?.phone
            ? setLocked({ title: t('account.profile.phone'), value: formatPhone(user.phone), message: t('account.profile.phoneLocked') })
            : setEditing('phone'))}
        />
        <InfoRow
          label="Email"
          value={user?.email}
          locked
          last
          onClick={() => setLocked({
            title: 'Email',
            value: user?.email,
            message: `${t('account.profile.emailLocked')}${google ? t('account.profile.emailGoogle') : ''}`,
          })}
        />
      </Card>


      {editing && <EditSheet key={editing} field={editing} user={user} onClose={close} save={save} />}
      {locked && <LockedSheet info={locked} onClose={close} />}
    </div>
  );
}
