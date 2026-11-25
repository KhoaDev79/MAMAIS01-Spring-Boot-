"use client";
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { X, MessageSquare } from 'lucide-react';
import { useSiteImages } from '@/lib/siteImages';
import { OPEN_COOKIE_SETTINGS } from '@/components/tracking/CookieConsent';
import { openHelp } from '@/components/chatbot/helpEvents';
import { HELP_FAQ, helpTopics, helpGroups, isOpenable } from '@/content/helpContent';
import { useT } from '@/i18n/LanguageProvider';
import useCart from '@/hooks/useCart';
import useAuthStore from '@/store/useAuthStore';
import { useHasMounted } from '@/hooks/useHasMounted';
import SiteImage from '@/components/ui/SiteImage';
import StoreMap from '@/components/ui/StoreMap';

/** Bỏ dấu tiếng Việt để tìm "phi ship" vẫn ra "Phí vận chuyển". */
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const searchText = (t) => fold([t.title, t.keywords || '', ...(t.body || [])].join(' '));

// Phân cấp chữ (không in đậm): tiêu đề phần 16px → tên nhóm 13px đen → chủ đề 12px xám (điện thoại: 11 → 10 → 9px, chia 2 cột)
const HEAD = 'text-[11px] sm:text-[16px] uppercase tracking-[0.02em] leading-tight text-[#111]';
const GROUP = 'block text-[10px] sm:text-[13px] uppercase tracking-[0.03em] leading-snug text-[#111]';
const ITEM = 'block text-left text-[9px] sm:text-[12px] uppercase tracking-[0.02em] sm:tracking-[0.03em] leading-snug text-[#5A5A5A]';

/** 1 chủ đề: có câu trả lời → nút mở khung trả lời; chưa có thông tin → chỉ là chữ (bấm không làm gì). */
function Topic({ id, topics, onOpen }) {
  const t = topics[id];
  if (!t) return null;
  if (!isOpenable(t)) return <span className={ITEM}>{t.title}</span>;
  return (
    <button type="button" onClick={() => onOpen(id)} className={`${ITEM} hover:text-[#111] hover:underline underline-offset-4 decoration-1`}>
      {t.title}
    </button>
  );
}

/** Khung trả lời trượt từ phải (điện thoại: toàn màn hình). Đóng: X, bấm ra ngoài, Esc. */
function TopicPanel({ id, topics, onClose }) {
  const { t: tr } = useT();
  const t = id ? topics[id] : null;
  useEffect(() => {
    if (!id) return undefined;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { html.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [id, onClose]);

  return (
    <AnimatePresence>
      {t && (
        <motion.div key="help-topic" className="fixed inset-0 z-[90] bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <motion.aside role="dialog" aria-modal="true" aria-label={t.title}
            className="absolute right-0 top-0 h-full w-full sm:w-[520px] bg-white overflow-y-auto px-6 sm:px-10 pt-6 pb-12"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
            <div className="flex justify-end">
              <button type="button" onClick={onClose} aria-label={tr('help.close')} className="p-2 -mr-2 text-[#111] hover:opacity-60"><X size={22} strokeWidth={1.25} /></button>
            </div>
            <h2 className="mt-8 text-[12px] sm:text-[20px] uppercase tracking-[0.01em] text-[#111]">{t.title}</h2>
            <div className="mt-6 flex flex-col gap-4 text-[12px] sm:text-[14px] leading-relaxed text-[#333]">
              {t.body?.map((p) => <p key={p}>{p}</p>)}
            </div>
            {t.map && <StoreMap className="mt-8" />}
            {t.links?.length > 0 && (
              <div className="mt-8 flex flex-col items-start gap-3">
                {t.links.map((l) => (
                  <Link key={l.href} href={l.href} onClick={onClose} className="text-[12px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] underline underline-offset-4">
                    {l.label}
                  </Link>
                ))}
              </div>
            )}
            <p className="mt-12 pt-6 border-t border-[#E5E5E5] text-[12px] sm:text-[13px] text-[#5A5A5A]">
              {tr('help.stillNeed')}{' '}
              <button type="button" onClick={() => { onClose(); openHelp(); }} className="text-[#111] underline underline-offset-4">{tr('help.askAi')}</button>
            </p>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const SIDE = 'text-[10px] sm:text-[13px] uppercase tracking-[0.02em] text-[#111] hover:opacity-60 transition-opacity';

/** Cột bên phải ảnh đầu trang (kiểu Zara): GIỎ [số món] · ĐĂNG NHẬP / TÀI KHOẢN · TRỢ GIÚP. Cuộn đi cùng ảnh. */
function SideNav() {
  const mounted = useHasMounted();
  const { totalQty, toggleCart } = useCart();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const signedIn = mounted && token;
  const { t } = useT();
  return (
    <nav aria-label={t('side.navAria')} className="absolute right-4 sm:right-6 lg:right-12 top-[88px] sm:top-[26%] z-10 flex flex-col items-end gap-3 sm:gap-4">
      <button type="button" onClick={toggleCart} className={`${SIDE} flex items-center gap-2`}>
        {t('side.bag')}
        <span className="inline-flex min-w-[22px] h-[17px] items-center justify-center border border-t-0 border-[#111] px-1 text-[10px] sm:text-[11px] leading-none tabular-nums">
          {mounted ? totalQty : 0}
        </span>
      </button>
      {signedIn
        ? <Link href={user?.role === 'admin' ? '/admin' : '/account'} className={SIDE}>{user?.role === 'admin' ? t('side.admin') : t('side.account')}</Link>
        : <Link href="/auth" className={SIDE}>{t('side.login')}</Link>}
      <Link href="/help" aria-current="page" className={SIDE}>{t('side.help')}</Link>
    </nav>
  );
}

/**
 * Trang Trợ giúp: ảnh đầu trang phủ trắng mờ + ô "Chúng tôi có thể giúp gì cho bạn?" (lọc chủ đề ngay khi gõ, Enter → hỏi
 * trợ lý AI), cột Thắc mắc thường gặp + các nhóm chủ đề, cuối trang mời hỏi AI / liên hệ. Nội dung: content/helpContent.js.
 */
export default function HelpPage() {
  const img = useSiteImages();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const closeTopic = useCallback(() => setOpenId(null), []);
  const { t: tr, lang } = useT();
  const topics = helpTopics(lang);
  const groups = helpGroups(lang);

  useEffect(() => { document.title = `${tr('meta.help')} — MAMAÉ Atelier`; }, [tr]);

  const open = (id) => {
    const t = topics[id];
    if (t?.action === 'cookie') window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS));
    else if (t?.action === 'chat') openHelp();
    else setOpenId(id);
  };

  const q = fold(query.trim());
  const results = useMemo(() => (q ? Object.keys(topics).filter((id) => searchText(topics[id]).includes(q)) : []), [q, topics]);

  return (
    <div className="bg-white">
      {/* ── Đầu trang ── */}
      <section className="relative h-[76vh] min-h-[520px] overflow-hidden">
        <SiteImage src={img('help.hero')} alt="" fill sizes="100vw" preload className="object-cover" />
        <div className="absolute inset-0 bg-white/55" />
        <SideNav />
        <div className="relative h-full flex flex-col items-center justify-center px-6 pt-10">
          <h1 className="text-[12px] sm:text-[20px] uppercase tracking-[0.02em] text-[#111]">{tr('help.title')}</h1>
          <form className="mt-20 sm:mt-28 w-full max-w-[760px]" role="search" onSubmit={(e) => { e.preventDefault(); if (query.trim()) openHelp(query.trim()); }}>
            <label htmlFor="help-search" className="sr-only">{tr('help.searchLabel')}</label>
            <input id="help-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off"
              placeholder={tr('help.searchPh')}
              className="w-full bg-transparent border-0 border-b border-[#111] rounded-none px-0 pb-2 text-[12px] sm:text-[15px] text-[#111] placeholder:text-[#111] placeholder:uppercase focus:outline-none focus:ring-0" />
          </form>
        </div>
      </section>

      {/* ── Chủ đề ── */}
      <section className="px-4 sm:px-10 lg:px-14 pt-10 sm:pt-16 pb-20">
        {q ? (
          <div className="max-w-[720px]">
            <p className={HEAD}>{tr('help.results', { q: query.trim() })}</p>
            {results.length ? (
              <div className="mt-8 flex flex-col gap-4">{results.map((id) => <Topic key={id} id={id} topics={topics} onOpen={open} />)}</div>
            ) : (
              <p className="mt-8 text-[12px] sm:text-[14px] text-[#5A5A5A]">
                {tr('help.noResults')}{' '}
                <button type="button" onClick={() => openHelp(query.trim())} className="text-[#111] underline underline-offset-4">{tr('help.askAi')}</button>
              </p>
            )}
          </div>
        ) : (
          <div className="grid gap-10 sm:gap-14 lg:grid-cols-[minmax(240px,max-content)_minmax(0,1fr)] lg:gap-x-16 xl:gap-x-24">
            {/* cột trái tự rộng theo tiêu đề dài nhất + khoảng cách cố định → 2 tiêu đề không bao giờ dính nhau */}
            <div>
              <h2 className={HEAD}>{tr('help.faq')}</h2>
              {/* điện thoại: 2 cột cho gọn */}
              <div className="mt-5 sm:mt-7 grid grid-cols-2 gap-x-4 gap-y-3 sm:flex sm:flex-col sm:gap-3.5">{HELP_FAQ.map((id) => <Topic key={id} id={id} topics={topics} onOpen={open} />)}</div>
            </div>
            <div className="min-w-0">
              <h2 className={HEAD}>{tr('help.allTopics')}</h2>
              <div className="mt-5 sm:mt-7 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-10 sm:gap-y-10 lg:grid-cols-3">
                {groups.map((g) => (
                  <div key={g.title}>
                    <h3 className={GROUP}>{g.title}</h3>
                    <div className="mt-3 sm:mt-3.5 flex flex-col gap-2 sm:gap-2.5">{g.topics.map((id) => <Topic key={id} id={id} topics={topics} onOpen={open} />)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Không tìm thấy? ── */}
        <div className="mt-24 flex items-start gap-4">
          <MessageSquare size={22} strokeWidth={1} className="shrink-0 text-[#111]" />
          <div>
            <p className="text-[11px] sm:text-[14px] uppercase tracking-[0.02em] text-[#111]">{tr('help.notFound')}</p>
            <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] sm:text-[12px]">
              <button type="button" onClick={() => openHelp()} className="text-[#111] underline underline-offset-4">{tr('help.askAi')}</button>
              <Link href="/contact" className="text-[#111] underline underline-offset-4">{tr('help.contactUs')}</Link>
            </p>
          </div>
        </div>
      </section>

      <TopicPanel id={openId} topics={topics} onClose={closeTopic} />
    </div>
  );
}
