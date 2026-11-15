"use client";
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronRight, Lock, Info } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import { getMeAPI } from '@/api/authApi';
import { Card, SectionHeader } from './AccountShell';
import Sheet, { SheetButton } from './Sheet';
import { GENDER_OPTIONS } from './accountConfig';

/* ─── Quy tắc kiểm tra (server kiểm tra lại, đây chỉ để báo lỗi sớm) ─── */
const NAME_RE = /^[\p{L}][\p{L}\s.'-]*$/u;
const normalizeName = (v) => v.replace(/\s+/g, ' ').trim();
const nameError = (v) => {
  const n = normalizeName(v);
  if (n.length < 2) return 'Họ tên cần ít nhất 2 ký tự';
  if (n.length > 100) return 'Họ tên tối đa 100 ký tự';
  if (!NAME_RE.test(n)) return 'Họ tên chỉ gồm chữ cái, không chứa số hay ký tự đặc biệt';
  return '';
};

const normalizePhone = (v) => {
  let d = v.replace(/[\s.-]/g, '');
  if (d.startsWith('+84')) d = `0${d.slice(3)}`;
  else if (d.startsWith('84') && d.length === 11) d = `0${d.slice(2)}`;
  return d;
};
const phoneError = (v) => (/^0[35789]\d{8}$/.test(normalizePhone(v)) ? '' : 'Số điện thoại Việt Nam gồm 10 số, bắt đầu bằng 03, 05, 07, 08 hoặc 09');
const formatPhone = (p) => (p && /^\d{10}$/.test(p) ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p);

// "2005-09-07" → "07/09/2005" (đọc trực tiếp chuỗi, không qua Date để khỏi lệch múi giờ)
const formatBirth = (s) => (s ? s.split('-').reverse().join('/') : '');

/** Giờ Việt Nam hôm nay → [năm, tháng, ngày] (khớp quy tắc tuổi ở server). */
const vnToday = () => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()).split('-').map(Number);
  return { y, m, d };
};
const birthError = ({ d, m, y }) => {
  if (!d || !m || !y) return 'Vui lòng chọn đủ ngày, tháng, năm';
  const t = vnToday();
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCDate() !== d) return 'Ngày không hợp lệ';
  const age = t.y - y - (t.m < m || (t.m === m && t.d < d) ? 1 : 0);
  if (date > new Date(Date.UTC(t.y, t.m - 1, t.d))) return 'Ngày sinh không được ở tương lai';
  if (age < 13) return 'Bạn cần từ 13 tuổi trở lên';
  if (y < 1900) return 'Năm sinh không hợp lệ';
  return '';
};
const pad = (n) => String(n).padStart(2, '0');

/* ─── Dòng thông tin ─── */
function InfoRow({ label, value, locked, onClick, last }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-5 min-h-[64px] text-left transition-colors hover:bg-[#FAFAFA] focus-visible:bg-[#FAFAFA] outline-none ${last ? '' : 'border-b border-[#EFEFEF]'}`}
    >
      <span className="text-sm text-[#111] shrink-0">{label}</span>
      <span className={`ml-auto min-w-0 truncate text-sm text-right ${value ? 'text-[#6B6B6B]' : 'text-[#BDBDBD] italic'}`}>
        {value || 'Chưa cập nhật'}
      </span>
      {locked
        ? <Lock size={16} strokeWidth={1.5} className="text-[#9E9E9E] shrink-0" aria-label="Đã khóa" />
        : <ChevronRight size={18} strokeWidth={1.5} className="text-[#BDBDBD] shrink-0" />}
    </button>
  );
}

const inputCls = 'w-full h-12 rounded-xl border border-[#E5E5E5] px-4 text-sm text-[#111] outline-none focus:border-[#111] transition-colors';
const selectCls = `${inputCls} appearance-none bg-white bg-no-repeat pr-9 bg-[length:16px] bg-[right_12px_center] bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236B6B6B' stroke-width='1.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")]`;

/* ─── Các hộp sửa ─── */
function EditSheet({ field, user, onClose, save }) {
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
    changed = phone.trim() !== '';
    payload = { phone: normalizePhone(phone) };
  } else if (field === 'gender') {
    changed = !!gender && gender !== user?.gender;
    payload = { gender };
  } else if (field === 'birthDate') {
    error = birthError(birth);
    changed = true;
    payload = { birthDate: `${birth.y}-${pad(birth.m)}-${pad(birth.d)}` };
  }

  // Ngày sinh: báo lỗi khi đã chọn đủ 3 ô; ô chữ: báo sau khi rời ô hoặc bấm Lưu
  const showError = !!error && (field === 'birthDate' ? !!(birth.d && birth.m && birth.y) : touched);

  const submit = async (e) => {
    e?.preventDefault();
    setTouched(true);
    if (error || !changed || saving) return;
    setSaving(true);
    const ok = await save(payload);
    setSaving(false);
    if (ok) onClose();
  };

  const meta = {
    name: { title: 'Họ và tên', desc: 'Tên hiển thị trên thẻ thành viên và đơn hàng' },
    phone: { title: 'Thêm số điện thoại', desc: 'Dùng để giao hàng và tra cứu đơn. Sau khi lưu, muốn đổi số vui lòng liên hệ shop.' },
    gender: { title: 'Giới tính', desc: null },
    birthDate: { title: 'Ngày sinh', desc: 'Ngày sinh chỉ cập nhật được 1 lần — dùng để gửi ưu đãi sinh nhật.' },
  }[field];

  const t = vnToday();
  const years = Array.from({ length: t.y - 13 - 1900 + 1 }, (_, i) => t.y - 13 - i);

  return (
    <Sheet
      open
      onClose={onClose}
      title={meta.title}
      description={meta.desc}
      footer={<>
        <SheetButton variant="secondary" onClick={onClose}>Hủy</SheetButton>
        <SheetButton onClick={submit} disabled={!changed || !!error || saving}>{saving ? 'Đang lưu…' : 'Lưu'}</SheetButton>
      </>}
    >
      <form onSubmit={submit} noValidate>
        {field === 'name' && (
          <input autoFocus className={inputCls} value={name} maxLength={100} autoComplete="name"
            onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} aria-label="Họ và tên" />
        )}
        {field === 'phone' && (
          <input autoFocus className={inputCls} value={phone} inputMode="tel" autoComplete="tel" placeholder="VD: 0901 234 567" maxLength={16}
            onChange={(e) => setPhone(e.target.value)} onBlur={() => setTouched(true)} aria-label="Số điện thoại" />
        )}
        {field === 'gender' && (
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Giới tính">
            {GENDER_OPTIONS.map((g) => (
              <button
                key={g.value}
                type="button"
                role="radio"
                aria-checked={gender === g.value}
                onClick={() => setGender(g.value)}
                className={`h-12 rounded-xl border text-sm transition-colors ${gender === g.value ? 'border-[#111] bg-[#111] text-white font-medium' : 'border-[#E5E5E5] text-[#111] hover:border-[#BDBDBD]'}`}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}
        {field === 'birthDate' && (
          <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-2">
            <select className={selectCls} value={birth.d} onChange={(e) => setBirth({ ...birth, d: +e.target.value })} aria-label="Ngày">
              <option value={0}>Ngày</option>
              {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{pad(i + 1)}</option>)}
            </select>
            <select className={selectCls} value={birth.m} onChange={(e) => setBirth({ ...birth, m: +e.target.value })} aria-label="Tháng">
              <option value={0}>Tháng</option>
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>Th {pad(i + 1)}</option>)}
            </select>
            <select className={selectCls} value={birth.y} onChange={(e) => setBirth({ ...birth, y: +e.target.value })} aria-label="Năm">
              <option value={0}>Năm</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        )}
        <p className="mt-2 min-h-[20px] text-[13px] text-[#DC2626]" role={showError ? 'alert' : undefined}>
          {showError ? error : ''}
        </p>
        {field === 'birthDate' && (
          <div className="flex gap-2 rounded-xl bg-[#FFF8E6] px-3.5 py-3 text-[13px] text-[#7A5B00]">
            <Info size={16} strokeWidth={1.5} className="shrink-0 mt-0.5" />
            Vui lòng kiểm tra kỹ. Sau khi lưu, muốn đổi ngày sinh bạn cần liên hệ shop.
          </div>
        )}
      </form>
    </Sheet>
  );
}

function LockedSheet({ info, onClose }) {
  return (
    <Sheet
      open
      onClose={onClose}
      title={info.title}
      footer={<SheetButton onClick={onClose}>Đã hiểu</SheetButton>}
    >
      {info.value && <p className="rounded-xl border border-[#EDEDED] bg-white px-4 py-3 text-sm text-[#111] break-all">{info.value}</p>}
      <p className="mt-3 text-[13px] leading-relaxed text-[#6B6B6B]">{info.message}</p>
    </Sheet>
  );
}

/** Thông tin cá nhân (spec 7.1): danh sách dòng, bấm dòng nào sửa riêng dòng đó. */
export default function ProfileSection() {
  const user = useAuthStore((s) => s.user);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const [editing, setEditing] = useState(null);
  const [locked, setLocked] = useState(null);
  const close = useCallback(() => { setEditing(null); setLocked(null); }, []);

  // Lấy bản mới nhất (ngày sinh / giới tính mới thêm ở 9.1, hoặc vừa được admin cập nhật). Lỗi mạng thì giữ bản đang có.
  useEffect(() => {
    getMeAPI().then(({ data }) => { if (data?.user) useAuthStore.setState({ user: data.user }); }).catch(() => {});
  }, []);

  const save = async (payload) => {
    const res = await updateProfile(payload);
    if (res.success) toast.success('Đã cập nhật');
    else toast.error(res.message);
    return res.success;
  };

  const genderLabel = GENDER_OPTIONS.find((g) => g.value === user?.gender)?.label;
  const google = user?.authProvider === 'google';

  return (
    <div>
      <SectionHeader title="Thông tin cá nhân" />

      <Card className="overflow-hidden">
        <InfoRow label="Họ và tên" value={user?.name} onClick={() => setEditing('name')} />
        <InfoRow
          label="Ngày sinh"
          value={formatBirth(user?.birthDate)}
          locked={!!user?.birthDate}
          onClick={() => (user?.birthDate
            ? setLocked({ title: 'Ngày sinh', value: formatBirth(user.birthDate), message: 'Ngày sinh chỉ cập nhật được 1 lần. Nếu cần sửa, vui lòng liên hệ shop kèm giấy tờ xác minh.' })
            : setEditing('birthDate'))}
        />
        <InfoRow label="Giới tính" value={genderLabel} onClick={() => setEditing('gender')} />
        <InfoRow
          label="Số điện thoại"
          value={formatPhone(user?.phone)}
          locked={!!user?.phone}
          onClick={() => (user?.phone
            ? setLocked({ title: 'Số điện thoại', value: formatPhone(user.phone), message: 'Số điện thoại đã được xác nhận và dùng để tra cứu đơn hàng. Để đổi số điện thoại, vui lòng liên hệ shop.' })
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
            message: `Email dùng để đăng nhập, không thay đổi được.${google ? ' Tài khoản của bạn đăng nhập bằng Google.' : ''}`,
          })}
        />
      </Card>


      {editing && <EditSheet key={editing} field={editing} user={user} onClose={close} save={save} />}
      {locked && <LockedSheet info={locked} onClose={close} />}
    </div>
  );
}
