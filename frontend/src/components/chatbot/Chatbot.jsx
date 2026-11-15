"use client";

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, X, Headset, RotateCcw, Square } from 'lucide-react';
import useCartStore from '@/store/useCartStore';
import Logo from '@/components/ui/Logo';
import useChatSession from './useChatSession';
import ChatMessage from './ChatMessage';
import { track } from '@/lib/tracking/tracker';

const QUICK_REPLIES = [
  'Tìm áo thun còn hàng',
  'Tư vấn size cho mình',
  'Sản phẩm bán chạy nhất',
  'Tra cứu đơn hàng',
  'Hạng thành viên của tôi',
  'Phí ship thế nào?',
  'Kiểm tra mã giảm giá',
];

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [showPrompt, setShowPrompt] = useState(false);
  const [hasDismissedPrompt, setHasDismissedPrompt] = useState(false);
  const isCartOpen = useCartStore((state) => state.isOpen);
  const { messages, isLoading, error, setError, send, stop, reset, showContact, loadHistory } = useChatSession();
  const messagesEndRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  // Lời chào nhỏ hiện sau 5 giây nếu khách chưa mở chat
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isOpen && !hasDismissedPrompt) setShowPrompt(true);
    }, 5000);
    return () => clearTimeout(timer);
  }, [isOpen, hasDismissedPrompt]);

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

  const openChat = () => {
    track('chat_open');
    loadHistory();
    setIsOpen(true);
    setShowPrompt(false);
    setHasDismissedPrompt(true);
    setTimeout(() => inputRef.current?.focus(), 250);
  };

  const closeChat = () => setIsOpen(false);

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
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-[136px] md:bottom-[156px] right-6 z-[9999] bg-white border border-[#E5E5E5] w-[calc(100vw-48px)] sm:w-[380px] h-[min(560px,calc(100dvh-170px))] shadow-2xl flex flex-col overflow-hidden rounded-2xl"
            role="dialog"
            aria-label="Trợ lý mua sắm MAMAIS01"
          >
            {/* Header */}
            <div className="bg-[#111] text-white px-4 py-3 flex justify-between items-center">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <Logo variant="light" size="sm" />
                  <span className="font-bold text-xs tracking-normal uppercase text-white/90">Assistant</span>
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
          </motion.div>
        )}
      </AnimatePresence>

      {/* Prompt Bubble */}
      <AnimatePresence>
        {showPrompt && !isOpen && (
          <motion.div
            initial={{ opacity: 0, x: 20, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.9 }}
            className="fixed bottom-[80px] md:bottom-[100px] right-[76px] md:right-[84px] z-[9999] bg-white text-black shadow-xl border border-[#E5E5E5] rounded-2xl rounded-br-sm px-4 py-3 flex items-center gap-3 cursor-pointer"
            onClick={openChat}
          >
            <div className="text-sm font-medium whitespace-nowrap">Xin chào! Bạn cần hỗ trợ gì không?</div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowPrompt(false);
                setHasDismissedPrompt(true);
              }}
              aria-label="Ẩn lời chào"
              className="text-gray-400 hover:text-gray-600 transition-colors p-1"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toggle Button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        animate={!isOpen ? { rotate: [0, -8, 8, -8, 8, -4, 4, 0] } : { rotate: 0 }}
        transition={!isOpen ? { duration: 0.5, repeat: Infinity, repeatDelay: 3 } : { duration: 0.2 }}
        onClick={() => (isOpen ? closeChat() : openChat())}
        aria-label={isOpen ? 'Đóng chat' : 'Mở chat với trợ lý'}
        className="fixed bottom-[76px] md:bottom-[96px] right-6 z-[9999] w-[44px] h-[44px] md:w-[52px] md:h-[52px] bg-white text-black mix-blend-difference rounded-full flex items-center justify-center shadow-lg hover:shadow-xl transition-shadow"
      >
        {isOpen ? <X className="w-6 h-6 md:w-7 md:h-7" /> : <MessageCircle className="w-6 h-6 md:w-7 md:h-7" />}
      </motion.button>
    </div>
  );
}
