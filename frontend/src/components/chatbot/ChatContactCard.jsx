import { MessageCircle, Phone, Mail } from 'lucide-react';
import { SHOP_CONTACT } from '@/lib/chatbot/knowledge';
import { useT } from '@/i18n/LanguageProvider';

const BUTTON = 'flex items-center gap-2 px-3 py-2 text-[11px] sm:text-xs font-medium border border-[#E5E5E5] rounded-lg hover:border-[#111] transition-colors';

/** Thẻ chuyển sang nhân viên thật */
export default function ChatContactCard() {
  const { t } = useT();
  return (
    <div className="bg-white border border-[#E5E5E5] rounded-xl p-3">
      <p className="text-[11px] sm:text-xs font-semibold mb-2">{t('chat.contactTitle')}</p>
      <div className="flex flex-col gap-1.5">
        <a href={SHOP_CONTACT.messenger} target="_blank" rel="noopener noreferrer" className={BUTTON}>
          <MessageCircle size={14} /> {t('chat.contactMessenger')}
        </a>
        <a href={SHOP_CONTACT.hotlineHref} className={BUTTON}>
          <Phone size={14} /> {t('chat.contactHotline', { n: SHOP_CONTACT.hotline })}
        </a>
        <a href={`mailto:${SHOP_CONTACT.email}`} className={BUTTON}>
          <Mail size={14} /> {SHOP_CONTACT.email}
        </a>
      </div>
    </div>
  );
}
