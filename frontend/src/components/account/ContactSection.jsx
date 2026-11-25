"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useEffect } from 'react';
import { MessageCircle, Phone, Mail, ChevronRight } from 'lucide-react';
import { SHOP_CONTACT } from '@/lib/chatbot/knowledge';
import { Card, SectionHeader } from './AccountShell';

/** Liên hệ shop — thông tin lấy từ cấu hình chung của shop (cùng nguồn với chatbot), không ghi cứng ở đây. */
export default function ContactSection() {
  const { t } = useT();
  useEffect(() => { document.title = `${t('meta.contact')} — MAMAÉ Atelier`; }, [t]);

  const channels = [
    { href: SHOP_CONTACT.messenger, icon: MessageCircle, title: t('account.contact.messenger'), sub: t('account.contact.fastest'), external: true },
    { href: SHOP_CONTACT.hotlineHref, icon: Phone, title: t('account.contact.hotline'), sub: SHOP_CONTACT.hotline },
    { href: `mailto:${SHOP_CONTACT.email}`, icon: Mail, title: t('account.contact.email'), sub: SHOP_CONTACT.email.toLowerCase() },
  ];

  return (
    <div>
      <SectionHeader title={t('account.contact.title')} />
      <Card className="overflow-hidden">
        {channels.map(({ href, icon: Icon, title, sub, external }, i) => (
          <a
            key={title}
            href={href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={`flex items-center gap-4 px-5 min-h-[72px] hover:bg-[#FAFAFA] transition-colors ${i < channels.length - 1 ? 'border-b border-[#EFEFEF]' : ''}`}
          >
            <span className="h-11 w-11 shrink-0 rounded-full bg-[#F5F5F5] flex items-center justify-center">
              <Icon size={20} strokeWidth={1.5} className="text-[#111]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] sm:text-sm font-medium text-[#111]">{title}</span>
              <span className="block text-[12px] sm:text-[13px] text-[#6B6B6B] truncate">{sub}</span>
            </span>
            <ChevronRight size={18} strokeWidth={1.5} className="text-[#BDBDBD]" />
          </a>
        ))}
      </Card>
    </div>
  );
}
