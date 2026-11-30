"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Check, ShieldCheck } from 'lucide-react';
import { changePasswordAPI } from '@/api/authApi';
import useAuthStore from '@/store/useAuthStore';
import { Card, SectionHeader } from './AccountShell';
import FieldError from '@/components/ui/FieldError';
import { focusInvalid } from '@/utils/fieldErrors';

const MESSAGES = { 'Current password is incorrect': 'account.security.wrongCurrent' };

function PasswordInput({ id, label, value, onChange, autoComplete, error }) {
  const [show, setShow] = useState(false);
  const { t } = useT();
  return (
    <div>
      <label htmlFor={id} className="block text-[12px] sm:text-[13px] font-medium text-[#111] mb-1.5">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          maxLength={72}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full h-12 rounded-xl border border-[#E5E5E5] focus:border-[#111] px-4 pr-12 text-sm text-[#111] outline-none transition-colors"
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? t('account.security.hide') : t('account.security.show')}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full flex items-center justify-center text-[#9E9E9E] hover:text-[#111]"
        >
          {show ? <EyeOff size={17} strokeWidth={1.5} /> : <Eye size={17} strokeWidth={1.5} />}
        </button>
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

function Rule({ ok, children }) {
  return (
    <li className={`flex items-center gap-2 text-[12px] sm:text-[13px] ${ok ? 'text-[#16A34A]' : 'text-[#6B6B6B]'}`}>
      <span className={`h-4 w-4 rounded-full flex items-center justify-center ${ok ? 'bg-[#16A34A] text-white' : 'border border-[#D4D4D4]'}`}>
        {ok && <Check size={11} strokeWidth={3} />}
      </span>
      {children}
    </li>
  );
}

export default function SecuritySection() {
  const user = useAuthStore((s) => s.user);
  const { t } = useT();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState(''); // vd. mật khẩu hiện tại sai → báo ngay dưới ô đó

  useEffect(() => { document.title = `${t('meta.security')} — MAMAÉ Atelier`; }, [t]);

  const rules = {
    length: form.next.length >= 8,
    differs: !!form.next && form.next !== form.current,
    match: !!form.confirm && form.next === form.confirm,
  };
  const valid = !!form.current && rules.length && rules.differs && rules.match;
  // Lỗi từng ô (chỉ hiện sau lần bấm đầu tiên), theo thứ tự trên form
  const errors = {
    'pw-current': !form.current ? t('account.security.needCurrent') : serverError,
    'pw-new': !rules.length ? t('account.security.errLen') : !rules.differs ? t('account.security.errDiff') : '',
    'pw-confirm': !form.confirm ? t('account.security.needConfirm') : !rules.match ? t('account.security.mismatch') : '',
  };
  const shown = (id) => (submitted ? errors[id] : '');
  const update = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); if (k === 'current') setServerError(''); };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid) {
      const first = Object.keys(errors).find((k) => errors[k]);
      requestAnimationFrame(() => focusInvalid(first));
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const { data } = await changePasswordAPI({ currentPassword: form.current, newPassword: form.next });
      // Đổi mật khẩu đăng xuất mọi phiên cũ → dùng ngay token mới server trả về để không bị văng ra
      if (data?.token) useAuthStore.setState({ token: data.token });
      toast.success(t('account.security.ok'));
      setForm({ current: '', next: '', confirm: '' });
      setSubmitted(false);
    } catch (err) {
      const msg = err.response?.data?.message;
      if (MESSAGES[msg]) {
        setServerError(t(MESSAGES[msg]));
        requestAnimationFrame(() => focusInvalid('pw-current'));
      } else toast.error(msg || t('account.security.fail'));
    } finally {
      setSaving(false);
    }
  };

  // Tài khoản tạo bằng mã email: chưa có mật khẩu → không có "mật khẩu hiện tại" để đổi
  if (user?.authProvider === 'email') {
    return (
      <div>
        <SectionHeader title={t('account.security.title')} />
        <Card className="p-6 flex gap-4">
          <span className="h-11 w-11 shrink-0 rounded-full bg-[#F5F5F5] flex items-center justify-center">
            <ShieldCheck size={22} strokeWidth={1.5} className="text-[#111]" />
          </span>
          <div className="text-[12px] sm:text-[13px] leading-relaxed text-[#6B6B6B]">
            <p className="text-[12px] sm:text-sm font-medium text-[#111]">{t('account.security.emailTitle')}</p>
            <p className="mt-1">{t('account.security.emailText', { email: user.email })}</p>
            <p className="mt-2">{t('account.security.emailMorePre')} <b className="text-[#111] font-medium">{t('account.security.emailMoreSteps')}</b> {t('account.security.emailMorePost')}</p>
          </div>
        </Card>
      </div>
    );
  }

  if (user?.authProvider === 'google') {
    return (
      <div>
        <SectionHeader title={t('account.security.title')} />
        <Card className="p-6 flex gap-4">
          <span className="h-11 w-11 shrink-0 rounded-full bg-[#F5F5F5] flex items-center justify-center">
            <ShieldCheck size={22} strokeWidth={1.5} className="text-[#111]" />
          </span>
          <div className="text-[12px] sm:text-[13px] leading-relaxed text-[#6B6B6B]">
            <p className="text-[12px] sm:text-sm font-medium text-[#111]">{t('account.security.googleTitle')}</p>
            <p className="mt-1">{t('account.security.googleText')}</p>
            <a href="https://myaccount.google.com/security" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center h-10 px-4 rounded-full border border-[#D4D4D4] text-[12px] sm:text-[13px] font-medium text-[#111] hover:border-[#111]">
              {t('account.security.googleLink')}
            </a>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <SectionHeader title={t('account.security.title')} />
      <Card className="p-5 sm:p-6 max-w-[520px]">
        <form onSubmit={submit} noValidate className="space-y-4">
          <input type="text" name="username" autoComplete="username" value={user?.email || ''} readOnly hidden />
          <PasswordInput id="pw-current" label={t('account.security.current')} value={form.current} autoComplete="current-password"
            onChange={update('current')} error={shown('pw-current') || serverError} />
          <PasswordInput id="pw-new" label={t('account.security.next')} value={form.next} autoComplete="new-password"
            onChange={update('next')} error={shown('pw-new')} />
          <PasswordInput id="pw-confirm" label={t('account.security.confirm')} value={form.confirm} autoComplete="new-password"
            onChange={update('confirm')} error={shown('pw-confirm')} />
          <ul className="space-y-1.5 py-1">
            <Rule ok={rules.length}>{t('account.security.ruleLen')}</Rule>
            <Rule ok={rules.differs}>{t('account.security.ruleDiff')}</Rule>
            <Rule ok={rules.match}>{t('account.security.ruleMatch')}</Rule>
          </ul>
          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-[#111] text-white text-[12px] sm:text-sm font-semibold hover:bg-[#333] disabled:bg-[#9E9E9E] transition-colors"
          >
            {saving ? t('account.saving') : t('account.security.submit')}
          </button>
        </form>
      </Card>
    </div>
  );
}
