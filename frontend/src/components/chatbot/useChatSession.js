"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n/LanguageProvider';
import useCartStore from '@/store/useCartStore';
import useAuthStore from '@/store/useAuthStore';
import { getTrackingIds } from '@/lib/tracking/tracker';

// Chatbot chạy ở đâu:
// - 'spring' (mặc định): backend Spring Boot + Spring AI  → POST {NEXT_PUBLIC_API_URL}/chat
// - 'next': bản cũ chạy trên server Next.js (dự phòng)     → POST /api/chat
const CHAT_ENDPOINT = process.env.NEXT_PUBLIC_CHAT_PROVIDER === 'next'
  ? '/api/chat'
  : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api'}/chat`;

const STORAGE_KEY = 'mamais01-chat';
const HISTORY_TTL_MS = 24 * 60 * 60 * 1000; // giữ lịch sử chat 24 giờ
const MAX_SAVED_MESSAGES = 40;

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function readHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Date.now() - saved.savedAt < HISTORY_TTL_MS && Array.isArray(saved.messages)) {
      return saved.messages;
    }
  } catch {
    // localStorage bị chặn hoặc dữ liệu hỏng: bắt đầu phiên mới
  }
  return [];
}

function writeHistory(messages) {
  try {
    if (!messages.length) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedAt: Date.now(), messages: messages.slice(-MAX_SAVED_MESSAGES) }));
  } catch {
    // bỏ qua: không lưu được thì chat vẫn hoạt động bình thường
  }
}

/**
 * Quản lý 1 phiên chat: gửi tin, đọc stream NDJSON từ /api/chat, lưu lịch sử.
 * Tin nhắn: { id, role: 'user'|'assistant', content, products?, orders?, contact?, local? }
 * (local = tin do giao diện tự thêm, không gửi cho AI)
 */
export default function useChatSession() {
  const { t, lang } = useT();
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const loadedRef = useRef(false);
  const abortRef = useRef(null);

  // Chỉ đọc lịch sử khi mở chat lần đầu (tránh lệch dữ liệu giữa server và client)
  const loadHistory = useCallback(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    setMessages(readHistory());
  }, []);

  useEffect(() => {
    if (loadedRef.current && !isLoading) writeHistory(messages);
  }, [messages, isLoading]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const updateAssistant = (id, patch) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch(m) } : m)));

  /** Gửi tin nhắn. Trả về false nếu thất bại (để giao diện trả lại nội dung vào ô nhập). */
  const send = useCallback(async (text) => {
    const content = text.trim();
    if (!content || isLoading) return true;

    const userMsg = { id: newId(), role: 'user', content };
    const assistantId = newId();
    const before = messages;
    const history = [...messages.filter((m) => !m.local && m.content), userMsg].map(({ role, content: c }) => ({ role, content: c }));

    setMessages([...before, userMsg, { id: assistantId, role: 'assistant', content: '' }]);
    setIsLoading(true);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;
    const { items } = useCartStore.getState();
    const { token } = useAuthStore.getState();

    let received = false;
    try {
      const res = await fetch(CHAT_ENDPOINT, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          messages: history,
          cart: { items: items.map(({ name, size, qty, price }) => ({ name, size, qty, price })) },
          tracking: getTrackingIds(), // null nếu khách chưa đồng ý tracking
          lang, // AI trả lời theo ngôn ngữ đang chọn trên website
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || t('chat.errConn'));
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let streamError = null;

      const handleEvent = (event) => {
        if (event.type === 'text') {
          received = true;
          updateAssistant(assistantId, (m) => ({ content: m.content + event.text }));
        } else if (event.type === 'products' || event.type === 'orders') {
          received = true;
          updateAssistant(assistantId, () => ({ [event.type]: event[event.type] }));
        } else if (event.type === 'suggestions') {
          // Câu gợi ý tiếp theo (khách bấm thay vì gõ)
          updateAssistant(assistantId, () => ({ suggestions: event.suggestions }));
        } else if (event.type === 'contact') {
          received = true;
          updateAssistant(assistantId, () => ({ contact: true }));
        } else if (event.type === 'reset') {
          // Model lỗi giữa chừng, model dự phòng sẽ trả lời lại từ đầu
          received = false;
          updateAssistant(assistantId, () => ({ content: '', products: undefined, orders: undefined, contact: undefined, suggestions: undefined }));
        } else if (event.type === 'error') {
          streamError = event.message;
        }
      };

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
          if (line.trim()) handleEvent(JSON.parse(line));
        }
      }
      if (buffer.trim()) handleEvent(JSON.parse(buffer));

      if (!received) throw new Error(streamError || t('chat.errBusy'));
      if (streamError) setError(streamError);
      return true;
    } catch (err) {
      if (err.name === 'AbortError') {
        // Khách bấm dừng: giữ phần đã nhận, bỏ bong bóng trống
        if (!received) setMessages(before);
        return received;
      }
      setError(err.message);
      if (!received) {
        setMessages(before);
        return false;
      }
      return true;
    } finally {
      abortRef.current = null;
      setIsLoading(false);
    }
  }, [isLoading, messages, t, lang]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
  }, []);

  /** Thêm thẻ liên hệ nhân viên ngay (không cần gọi AI) */
  const showContact = useCallback(() => {
    setMessages((prev) => [
      ...prev,
      { id: newId(), role: 'assistant', local: true, content: t('chat.contactIntro'), contact: true },
    ]);
  }, [t]);

  return { messages, isLoading, error, setError, send, stop, reset, showContact, loadHistory };
}
