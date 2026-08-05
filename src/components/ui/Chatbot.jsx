"use client";

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, X, Send } from 'lucide-react';
import useCartStore from '@/store/useCartStore';
import Logo from './Logo';

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [hasDismissedPrompt, setHasDismissedPrompt] = useState(false);
  const isCartOpen = useCartStore((state) => state.isOpen);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isOpen && !hasDismissedPrompt) {
        setShowPrompt(true);
      }
    }, 5000);
    return () => clearTimeout(timer);
  }, [isOpen, hasDismissedPrompt]);

  useEffect(() => {
    if (isOpen) {
      setShowPrompt(false);
      setHasDismissedPrompt(true);
    }
  }, [isOpen]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg = { id: Date.now().toString(), role: 'user', content: input };
    const newMessages = [...messages, userMsg];

    setMessages(newMessages);
    setInput('');
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages })
      });

      if (!res.ok) {
        let errData = {};
        try { errData = await res.json(); } catch (e) {}

        if (errData.error?.includes('exceeded your current quota') || errData.error?.includes('429')) {
          throw new Error('Đã đạt giới hạn tin nhắn miễn phí của Google. Vui lòng đợi 1 phút và thử lại.');
        }
        throw new Error(errData.error || 'Lỗi mạng. Vui lòng thử lại.');
      }

      const assistantId = Date.now().toString();
      setMessages(prev => [...prev, { id: assistantId, role: 'assistant', content: '' }]);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let assistantText = '';

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
          const chunkValue = decoder.decode(value, { stream: true });
          assistantText += chunkValue;

          setMessages(prev => {
            const newMsg = [...prev];
            const lastIndex = newMsg.length - 1;
            if (newMsg[lastIndex].role === 'assistant' && newMsg[lastIndex].id === assistantId) {
              newMsg[lastIndex] = { ...newMsg[lastIndex], content: assistantText };
            }
            return newMsg;
          });
        }
      }

      if (assistantText.trim() === '') {
        setMessages(prev => prev.filter(m => m.id !== assistantId));
        throw new Error('AI đang quá tải. Vui lòng thử lại sau ít phút!');
      }
    } catch (err) {
      setError({ message: err.message });
      // Remove the user message if it failed to get any response
      if (messages.length > 0) {
        setMessages(messages); // Revert to old messages
      }
    } finally {
      setIsLoading(false);
    }
  };

  const messagesEndRef = useRef(null);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div id="chatbot-wrapper" style={{ display: isCartOpen ? 'none' : 'block' }}>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-[136px] md:bottom-[156px] right-6 z-[9999] bg-white border border-[#E5E5E5] w-[calc(100vw-48px)] sm:w-[360px] h-[500px] sm:h-[530px] shadow-2xl flex flex-col overflow-hidden rounded-2xl"
          >
            {/* Header */}
            <div className="bg-[#111] text-white px-4 py-4 flex justify-between items-center">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <Logo variant="light" size="sm" />
                  <span className="font-bold text-xs tracking-normal uppercase text-white/90">Assistant</span>
                </div>
                <p className="text-[10px] text-gray-400 mt-0.5">Powered by AI</p>
              </div>
              <button onClick={() => setIsOpen(false)} className="text-white hover:text-gray-300 transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 bg-[#FAFAFA] flex flex-col gap-4">
              {messages.length === 0 && (
                <div className="text-center text-gray-500 text-xs mt-4 leading-relaxed">
                  Xin chào! Tôi là trợ lý ảo của <Logo variant="dark" size="xs" className="mx-0.5" />. Bạn cần tư vấn về sản phẩm nào?
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#111] text-white rounded-br-none'
                        : 'bg-white text-black border border-[#E5E5E5] rounded-bl-none shadow-sm'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {isLoading && messages.length > 0 && messages[messages.length - 1].role === 'user' && (
                <div className="flex justify-start">
                  <div className="bg-white border border-[#E5E5E5] text-gray-500 rounded-2xl rounded-bl-none px-4 py-3 text-sm shadow-sm flex gap-1">
                    <span className="animate-bounce">.</span>
                    <span className="animate-bounce delay-100">.</span>
                    <span className="animate-bounce delay-200">.</span>
                  </div>
                </div>
              )}
              {error && (
                <div className="text-red-500 text-xs text-center my-2 p-2 bg-red-50 rounded">
                  Lỗi kết nối: {error.message}
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <form
              onSubmit={onSubmit}
              className="p-3 bg-white border-t border-[#E5E5E5] flex items-center gap-2"
            >
              <input
                name="prompt"
                className="flex-1 px-4 py-2 bg-[#F5F5F5] rounded-full text-sm outline-none border border-transparent focus:border-[#111] transition-colors"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Nhắn tin cho MAMAIS01..."
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={isLoading || !input || input.trim() === ''}
                className="w-9 h-9 bg-[#111] text-white rounded-full hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex-shrink-0 flex items-center justify-center"
              >
                <img src="/send-alt-1-svgrepo-com.svg" alt="Send" className="w-[20px] h-[20px] invert relative right-[-1.5px] top-[0.5px]" />
              </button>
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
            onClick={() => setIsOpen(true)}
          >
            <div className="text-sm font-medium whitespace-nowrap">
             Xin chào! Bạn cần hỗ trợ gì không?
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowPrompt(false);
                setHasDismissedPrompt(true);
              }}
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
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-[76px] md:bottom-[96px] right-6 z-[9999] w-[44px] h-[44px] md:w-[52px] md:h-[52px] bg-white text-black mix-blend-difference rounded-full flex items-center justify-center shadow-lg hover:shadow-xl transition-shadow"
      >
        {isOpen ? <X className="w-6 h-6 md:w-7 md:h-7" /> : <MessageCircle className="w-6 h-6 md:w-7 md:h-7" />}
      </motion.button>
    </div>
  );
}
