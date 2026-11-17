"use client";

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Headset, RotateCcw, Square } from 'lucide-react';
import useCartStore from '@/store/useCartStore';
import Logo from '@/components/ui/Logo';
import useChatSession from './useChatSession';
import ChatMessage from './ChatMessage';
import { track } from '@/lib/tracking/tracker';
import { OPEN_HELP, MESSENGER_URL } from './helpEvents';

const QUICK_REPLIES = [
  'Tìm áo thun còn hàng',
  'Tư vấn size cho mình',
  'Sản phẩm bán chạy nhất',
  'Tra cứu đơn hàng',
  'Hạng thành viên của tôi',
  'Phí ship thế nào?',
  'Kiểm tra mã giảm giá',
];

/**
 * Hộp Trợ giúp: trợ lý AI dạng hộp giữa màn hình (điện thoại: toàn màn hình), nền mờ phía sau.
 * Không có nút nổi — mở từ trang Trợ giúp (/help) qua openHelp() trong helpEvents.js. Đóng: nút X, bấm ra ngoài, phím Esc.
 * Logic trò chuyện ở useChatSession.
 */
export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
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
            className="bg-white w-full h-[100dvh] sm:w-[560px] sm:h-[min(720px,calc(100dvh-48px))] shadow-2xl flex flex-col overflow-hidden sm:rounded-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Trợ giúp — trợ lý mua sắm MAMAIS01"
          >
            {/* Header */}
            <div className="bg-[#111] text-white px-4 py-3 flex justify-between items-center">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <Logo variant="light" size="sm" />
                  <span className="font-bold text-xs tracking-normal uppercase text-white/90">Trợ giúp</span>
                </div>
                <p className="text-[10px] text-gray-400 mt-0.5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" /> Trợ lý AI · Trả lời ngay
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={showContact} title="Gặp nhân viên" aria-label="Gặp nhân viên" className="p-1.5 rounded-full hover:bg-white/10 transition-colors">
                  <Headset size={17} />
                </button>
                {messages.length > 0 && (
                  <button onClick={reset} title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới" className="p-1.5 rounded-full hover:bg-white/10 transition-colors">
                    <RotateCcw size={16} />
                  </button>
                )}
                <button onClick={closeChat} title="Đóng" aria-label="Đóng" className="p-1.5 rounded-full hover:bg-white/10 transition-colors">
                  <X size={19} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div ref={listRef} className="relative flex-1 overflow-y-auto p-4 bg-[#FAFAFA] flex flex-col gap-4" aria-live="polite">
              {messages.length === 0 && (
                <div className="flex flex-col items-center gap-4 mt-2">
                  <p className="text-center text-gray-500 text-xs leading-relaxed">
                    Xin chào! Mình là trợ lý ảo của <Logo variant="dark" size="xs" className="mx-0.5" />.<br />
                    Mình có thể giúp bạn tìm sản phẩm, tư vấn size, tra cứu đơn hàng và mã giảm giá.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {QUICK_REPLIES.map((q) => (
                      <button
                        key={q}
                        onClick={() => submit(q, { quickReply: true })}
                        className="text-xs px-3 py-1.5 bg-white border border-[#E5E5E5] rounded-full hover:border-[#111] transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) =>
                m.role === 'assistant' && !m.content && !m.products && !m.orders && !m.contact ? null : (
                  <ChatMessage key={m.id} message={m} onNavigate={closeChat} />
                )
              )}

              {/* Gợi ý câu tiếp theo: chỉ dưới câu trả lời MỚI NHẤT, khi AI đã trả lời xong */}
              {!isLoading && lastMessage?.role === 'assistant' && lastMessage.suggestions?.length > 0 && (
                <div className="flex flex-wrap gap-2 pl-1" aria-label="Gợi ý câu hỏi tiếp theo">
                  {lastMessage.suggestions.map((q) => (
                    <button
                      key={q}
                      onClick={() => submit(q, { quickReply: true })}
                      className="text-xs text-left px-3 py-1.5 bg-white border border-[#E5E5E5] rounded-full hover:border-[#111] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {waitingFirstToken && (
                <div className="flex justify-start">
                  <div className="bg-white border border-[#E5E5E5] text-gray-500 rounded-2xl rounded-bl-none px-4 py-3 text-sm shadow-sm flex gap-1">
                    <span className="animate-bounce">.</span>
                    <span className="animate-bounce delay-100">.</span>
                    <span className="animate-bounce delay-200">.</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="text-red-600 text-xs text-center p-2 bg-red-50 rounded flex items-center justify-center gap-2">
                  <span>{error}</span>
                  <button onClick={() => setError(null)} aria-label="Ẩn lỗi" className="text-red-400 hover:text-red-600">
                    <X size={12} />
                  </button>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form onSubmit={onSubmit} className="p-3 bg-white border-t border-[#E5E5E5] flex items-center gap-2">
              <input
                ref={inputRef}
                name="prompt"
                className="flex-1 px-4 py-2 bg-[#F5F5F5] rounded-full text-sm outline-none border border-transparent focus:border-[#111] transition-colors"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Nhắn tin cho MAMAIS01..."
                autoComplete="off"
                maxLength={1000}
              />
              {isLoading ? (
                <button
                  type="button"
                  onClick={stop}
                  title="Dừng trả lời"
                  aria-label="Dừng trả lời"
                  className="w-9 h-9 bg-[#111] text-white rounded-full hover:bg-gray-800 transition-colors flex-shrink-0 flex items-center justify-center"
                >
                  <Square size={13} fill="currentColor" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Gửi"
                  className="w-9 h-9 bg-[#111] text-white rounded-full hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex-shrink-0 flex items-center justify-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/send-alt-1-svgrepo-com.svg" alt="" className="w-[20px] h-[20px] invert relative right-[-1.5px] top-[0.5px]" />
                </button>
              )}
            </form>

            {/* Gặp người thật qua Messenger */}
            <div className="px-4 pb-3 bg-white text-center text-[11px] text-[#8A8A8A]">
              Cần người thật hỗ trợ?{' '}
              <a href={MESSENGER_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#111] underline underline-offset-2 hover:text-[#6B6B6B]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/messenger-color.svg" alt="" className="w-3.5 h-3.5" />
                Nhắn qua Messenger
              </a>
            </div>
          </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
