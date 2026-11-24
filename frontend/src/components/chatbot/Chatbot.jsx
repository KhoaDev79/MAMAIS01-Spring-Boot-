"use client";

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Headset, RotateCcw, Square, SendHorizontal, ArrowRight, Shirt, Tag, PackageSearch, Crown, MessageCircle } from 'lucide-react';
import useCartStore from '@/store/useCartStore';
import Logo from '@/components/ui/Logo';
import { display } from '@/components/home/fonts'; // Playfair Display — chữ "Xin chàooo"
import useChatSession from './useChatSession';
import ChatMessage from './ChatMessage';
import { track } from '@/lib/tracking/tracker';
import { OPEN_HELP, MESSENGER_URL } from './helpEvents';
import { useT } from '@/i18n/LanguageProvider';

/**
 * Hộp Trợ giúp: trợ lý AI dạng hộp giữa màn hình (điện thoại: toàn màn hình), nền mờ phía sau.
 * Màn chào: logo thương hiệu canh giữa, "Xin chào!", lời mời gửi câu hỏi, các câu gợi ý.
 * Không có nút nổi — mở từ trang Trợ giúp (/help) qua openHelp() trong helpEvents.js. Đóng: nút X, bấm ra ngoài, phím Esc.
 * Logic trò chuyện ở useChatSession.
 */
/** Icon cho từng câu gợi ý (theo thứ tự chat.quick): sản phẩm · ưu đãi · đơn hàng · hạng thành viên. */
const QUICK_ICONS = [Shirt, Tag, PackageSearch, Crown];

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useT();
  const [input, setInput] = useState('');
  const isCartOpen = useCartStore((state) => state.isOpen);
  const { messages, isLoading, error, setError, send, stop, reset, showContact, loadHistory } = useChatSession();
  const messagesEndRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  // Tự cuộn tới tin mới nhất. Nếu tin cuối dài hơn khung chat (có thẻ sản phẩm),
  // cuộn tới đầu tin để khách đọc câu trả lời trước rồi mới xem thẻ.
  useEffect(() => {
    const list = listRef.current;
    const all = list?.querySelectorAll('[data-chat-message]');
    const last = all?.[all.length - 1];
    if (list && last && last.offsetHeight > list.clientHeight - 32) {
      // list có position: relative nên offsetTop tính từ đầu khung chat
      list.scrollTo({ top: last.offsetTop - 8, behavior: 'smooth' });
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, isLoading, error]);

  const closeChat = () => setIsOpen(false);

  // Mở khi có nơi gọi openHelp() (trang Trợ giúp, …)
  useEffect(() => {
    const open = (e) => {
      track('chat_open');
      if (e?.detail?.question) setInput(e.detail.question); // câu hỏi từ ô tìm kiếm trang Trợ giúp
      loadHistory();
      setIsOpen(true);
      setTimeout(() => inputRef.current?.focus(), 250);
    };
    window.addEventListener(OPEN_HELP, open);
    return () => window.removeEventListener(OPEN_HELP, open);
  }, [loadHistory]);

  // Đang mở: khóa cuộn trang phía sau, Esc để đóng
  useEffect(() => {
    if (!isOpen) return undefined;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setIsOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { html.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [isOpen]);

  const submit = async (text, { quickReply = false } = {}) => {
    if (!text.trim() || isLoading) return;
    // Chỉ ghi độ dài, không ghi nội dung tin nhắn
    track('chat_message', { length: text.trim().length, quickReply });
    setInput('');
    const ok = await send(text);
    if (!ok) setInput(text); // gửi thất bại: trả lại nội dung để khách gửi lại
  };

  const onSubmit = (e) => {
    e.preventDefault();
    submit(input);
  };

  const lastMessage = messages[messages.length - 1];
  const waitingFirstToken =
    isLoading && lastMessage?.role === 'assistant' && !lastMessage.content && !lastMessage.products && !lastMessage.orders;

  return (
    <div id="chatbot-wrapper" style={{ display: isCartOpen ? 'none' : 'block' }}>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="help-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onMouseDown={(e) => { if (e.target === e.currentTarget) closeChat(); }}
            className="fixed inset-0 z-[9999] bg-black/45 backdrop-blur-[2px] flex items-center justify-center sm:p-6"
          >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            // máy tính: hộp cao gần trọn màn hình (tối đa 900px, chừa 40px trên dưới), bo góc 28px
            className="relative bg-white w-full h-[100dvh] sm:w-[640px] sm:h-[min(900px,calc(100dvh-80px))] shadow-[0_24px_80px_rgba(0,0,0,0.25)] flex flex-col overflow-hidden sm:rounded-[28px]"
            role="dialog"
            aria-modal="true"
            aria-label={t('chat.aria')}
          >
            {/* Đầu hộp: trắng, gọn — giữa: logo (khi đang trò chuyện); phải: các nút */}
            {/* chưa trò chuyện: các nút nổi ở góc phải (absolute) → logo màn chào nằm sát phía trên, không bị đẩy xuống */}
            <div className={`px-4 sm:px-5 h-14 shrink-0 flex items-center justify-end ${messages.length ? 'relative border-b border-[#F0F0F0]' : 'absolute top-0 right-0 z-10'}`}>
              {messages.length > 0 && (
                <span className="absolute left-1/2 -translate-x-1/2"><Logo variant="dark" size="sm" /></span>
              )}
              {/* màn chào: nút nằm trên mảng nền tối → màu trắng */}
              <div className={`flex items-center gap-0.5 ${messages.length ? 'text-[#111]' : 'text-white'}`}>
                <button onClick={showContact} title={t('chat.staff')} aria-label={t('chat.staff')} className={`p-2 rounded-full transition-colors ${messages.length ? 'hover:bg-[#F2F2F2]' : 'hover:bg-white/15'}`}>
                  <Headset size={17} strokeWidth={1.6} />
                </button>
                {messages.length > 0 && (
                  <button onClick={reset} title={t('chat.newChat')} aria-label={t('chat.newChat')} className={`p-2 rounded-full transition-colors ${messages.length ? 'hover:bg-[#F2F2F2]' : 'hover:bg-white/15'}`}>
                    <RotateCcw size={16} strokeWidth={1.6} />
                  </button>
                )}
                <button onClick={closeChat} title={t('chat.close')} aria-label={t('chat.close')} className={`p-2 rounded-full transition-colors ${messages.length ? 'hover:bg-[#F2F2F2]' : 'hover:bg-white/15'}`}>
                  <X size={19} strokeWidth={1.6} />
                </button>
              </div>
            </div>

            {/* Tin nhắn */}
            <div ref={listRef} className={`relative flex-1 overflow-y-auto px-4 sm:px-5 ${messages.length ? 'py-5' : 'pt-3 pb-5'} flex flex-col gap-4`} aria-live="polite">
              {messages.length === 0 && (
                // Màn chào: logo → lời chào → câu gợi ý xếp liền nhau, cả cụm nằm sát phía trên hộp (ngang hàng các nút góc phải)
                <div className="flex-1 flex flex-col justify-start gap-8 sm:gap-10 pb-4">
                  {/* mảng nền cho cụm logo + lời chào: tràn hết bề ngang hộp, sát mép trên, bo 2 góc dưới */}
                  <div className="-mx-4 sm:-mx-5 -mt-3 flex flex-col items-center text-center px-6 pt-6 sm:pt-7 pb-7 sm:pb-8 rounded-b-[24px] bg-studio-dark">
                    <Logo variant="light" size="xl" className="sm:!text-[46px]" />
                    <p className={`${display.className} mt-1.5 sm:mt-2 text-[24px] sm:text-[30px] leading-tight italic font-normal tracking-[-0.005em] text-white`}>{t('chat.hello')}</p>
                    <p className="mt-1 text-[14px] sm:text-[15px] leading-relaxed text-balance text-white/70 sm:whitespace-nowrap">{t('chat.intro')}</p>
                  </div>
                  {/* Câu gợi ý: danh sách dọc, mỗi dòng 1 thẻ (chữ + emoji bên trái, nút mũi tên bên phải).
                      Dòng cuối "gặp nhân viên" mở thẻ liên hệ ngay (như nút tai nghe), không hỏi qua AI. */}
                  <ul className="flex flex-col gap-2 sm:gap-2.5" aria-label={t('chat.quickTitle')}>
                    {[...t('chat.quick').map((q, i) => ({ q, Icon: QUICK_ICONS[i] || MessageCircle, run: () => submit(q, { quickReply: true }) })),
                      { q: t('chat.quickStaff'), Icon: Headset, run: showContact }].map(({ q, Icon, run }) => (
                      <li key={q}>
                        <button type="button" onClick={run}
                          className="group w-full flex items-center gap-3 sm:gap-3.5 text-left pl-2 sm:pl-2.5 pr-2.5 sm:pr-3 py-2 sm:py-2.5 bg-white border border-[#E8E8E8] rounded-2xl hover:border-[#111] transition-colors">
                          {/* icon nét mảnh trong ô vuông bo tròn, nền đen huyền bí như mảng chào */}
                          <span aria-hidden="true"
                            className="shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-studio-dark text-white flex items-center justify-center group-hover:brightness-150 transition-[filter]">
                            <Icon size={17} strokeWidth={1.6} />
                          </span>
                          <span className="flex-1 text-[14px] sm:text-[15px] leading-snug text-[#111]">{q}</span>
                          <span aria-hidden="true"
                            className="shrink-0 w-7 h-7 rounded-full bg-[#E5E5E5] text-white flex items-center justify-center group-hover:bg-[#111] transition-colors">
                            <ArrowRight size={15} strokeWidth={2} />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {messages.map((m) =>
                m.role === 'assistant' && !m.content && !m.products && !m.orders && !m.contact ? null : (
                  <ChatMessage key={m.id} message={m} onNavigate={closeChat} />
                )
              )}

              {/* Gợi ý câu tiếp theo: chỉ dưới câu trả lời MỚI NHẤT, khi AI đã trả lời xong */}
              {!isLoading && lastMessage?.role === 'assistant' && lastMessage.suggestions?.length > 0 && (
                <div className="flex flex-wrap gap-2" aria-label={t('chat.suggestAria')}>
                  {lastMessage.suggestions.map((q) => (
                    <button
                      key={q}
                      onClick={() => submit(q, { quickReply: true })}
                      className="text-[12px] text-left px-3.5 py-2 bg-white border border-[#E5E5E5] text-[#111] rounded-full hover:border-[#111] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {waitingFirstToken && (
                <div className="flex justify-start" aria-label="…">
                  <div className="bg-[#F4F4F4] rounded-[20px] rounded-bl-md px-4 py-3.5 flex items-center gap-1">
                    {[0, 150, 300].map((d) => (
                      <span key={d} className="w-1.5 h-1.5 rounded-full bg-[#9A9A9A] animate-bounce" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                </div>
              )}

              {error && (
                <div className="text-red-600 text-xs text-center px-3 py-2 bg-red-50 rounded-full flex items-center justify-center gap-2">
                  <span>{error}</span>
                  <button onClick={() => setError(null)} aria-label={t('chat.hideError')} className="text-red-400 hover:text-red-600">
                    <X size={12} />
                  </button>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Ô nhập: bo tròn, nút gửi nằm trong ô */}
            <div className="px-4 sm:px-5 pt-2 pb-4 bg-white">
              <form onSubmit={onSubmit}
                className="flex items-center gap-2 h-[52px] pl-5 pr-1.5 bg-white rounded-full border border-[#E5E5E5] shadow-[0_2px_12px_rgba(0,0,0,0.05)] focus-within:border-[#BDBDBD] transition-colors">
                <input
                  ref={inputRef}
                  name="prompt"
                  className="flex-1 min-w-0 bg-transparent text-[14px] text-[#111] placeholder:text-[#9A9A9A] outline-none"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('chat.placeholder')}
                  autoComplete="off"
                  maxLength={1000}
                />
                {isLoading ? (
                  <button
                    type="button"
                    onClick={stop}
                    title={t('chat.stop')}
                    aria-label={t('chat.stop')}
                    className="w-10 h-10 bg-studio-dark text-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.25)] hover:brightness-125 transition-[filter] flex-shrink-0 flex items-center justify-center"
                  >
                    <Square size={12} fill="currentColor" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    aria-label={t('chat.send')}
                    // nền tối kiểu đèn studio giống mảng chào phía trên (.bg-studio-dark), icon trắng; chưa gõ thì mờ đi
                    className="w-10 h-10 rounded-full bg-studio-dark text-white shadow-[0_2px_8px_rgba(0,0,0,0.25)] hover:brightness-125 disabled:opacity-60 disabled:shadow-none disabled:hover:brightness-100 disabled:cursor-not-allowed transition-[opacity,filter] flex-shrink-0 flex items-center justify-center"
                  >
                    <SendHorizontal size={18} strokeWidth={1.9} className="translate-x-[1px]" />
                  </button>
                )}
              </form>

              {/* Gặp người thật qua Messenger: chữ xám + link có icon (không nền) */}
              <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-[#9A9A9A]">
                <span>{t('chat.human')}</span>
                <a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#111] hover:opacity-60 transition-opacity">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/messenger-color.svg" alt="" className="w-3.5 h-3.5" />
                  {t('chat.messenger')}
                </a>
              </div>
            </div>
          </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
