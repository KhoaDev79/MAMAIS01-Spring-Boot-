import { MessageCircle, Phone, Mail } from 'lucide-react';
import { SHOP_CONTACT } from '@/lib/chatbot/knowledge';

const BUTTON = 'flex items-center gap-2 px-3 py-2 text-xs font-medium border border-[#E5E5E5] rounded-lg hover:border-[#111] transition-colors';

/** Thẻ chuyển sang nhân viên thật */
export default function ChatContactCard() {
  return (
    <div className="bg-white border border-[#E5E5E5] rounded-xl p-3">
      <p className="text-xs font-semibold mb-2">Liên hệ nhân viên MAMAIS01</p>
      <div className="flex flex-col gap-1.5">
        <a href={SHOP_CONTACT.messenger} target="_blank" rel="noopener noreferrer" className={BUTTON}>
          <MessageCircle size={14} /> Nhắn tin qua Messenger
        </a>
        <a href={SHOP_CONTACT.hotlineHref} className={BUTTON}>
          <Phone size={14} /> Gọi hotline {SHOP_CONTACT.hotline}
        </a>
        <a href={`mailto:${SHOP_CONTACT.email}`} className={BUTTON}>
          <Mail size={14} /> {SHOP_CONTACT.email}
        </a>
      </div>
    </div>
  );
}
