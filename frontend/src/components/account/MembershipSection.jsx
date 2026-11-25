"use client";
import { useT } from '@/i18n/LanguageProvider';
import { useEffect } from 'react';
import { Check, Truck, BadgePercent, Ticket, RefreshCcw } from 'lucide-react';
import { formatVND } from '@/utils/formatCurrency';
import { useAccount } from './AccountContext';
import { Card, SectionHeader } from './AccountShell';
import MembershipCard, { TierBadge } from './MembershipCard';
import { tierStyle } from './accountConfig';

const pct = (n) => `${+Number(n).toFixed(1)}%`;

function Ladder({ tiers, current, spend }) {
  const { t: tr } = useT();
  const currentIdx = tiers.findIndex((t) => t.code === current?.code);
  return (
    <ol className="space-y-2">
      {tiers.map((t, i) => {
        const reached = spend >= t.minSpend;
        const isCurrent = i === currentIdx;
        return (
          <li
            key={t.code}
            className={`relative flex items-center gap-4 rounded-2xl px-4 sm:px-5 py-4 transition-colors ${
              isCurrent ? 'bg-[#111] text-white shadow-[0_8px_24px_rgba(0,0,0,0.15)]' : 'bg-white border border-[#EDEDED]'
            }`}
            style={isCurrent ? { backgroundImage: tierStyle(t).card } : undefined}
          >
            <div className={`rounded-full ${isCurrent ? '' : 'bg-[#111]'}`}>
              <TierBadge tier={t} size={44} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[12px] sm:text-[15px] font-semibold tracking-tight">{t.name}</p>
                {isCurrent && <span className="h-5 px-2 rounded-full bg-white text-[#111] text-[11px] font-semibold leading-5">{tr('account.member.yours')}</span>}
              </div>
              <p className={`mt-0.5 text-[12px] sm:text-[13px] ${isCurrent ? 'text-white/70' : 'text-[#6B6B6B]'}`}>
                {tr('account.member.from')} <span className="tabular-nums">{formatVND(t.minSpend)}</span>
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className={`text-[14px] sm:text-xl font-semibold tabular-nums ${isCurrent ? 'text-white' : 'text-[#111]'}`}>−{pct(t.discountPercent)}</p>
              <p className={`text-[11px] ${isCurrent ? 'text-white/60' : 'text-[#9E9E9E]'}`}>{tr('account.member.everyOrder')}</p>
            </div>
            {reached && !isCurrent && (
              <span className="absolute -top-1.5 -left-1.5 h-5 w-5 rounded-full bg-[#16A34A] text-white flex items-center justify-center ring-2 ring-white" aria-label={tr('account.member.reached')}>
                <Check size={12} strokeWidth={3} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default function MembershipSection() {
  const { membership: m, membershipLoading } = useAccount();
  const { t } = useT();
  useEffect(() => { document.title = `${t('meta.membership')} — MAMAÉ Atelier`; }, [t]);

  const rules = [
    { icon: BadgePercent, title: t('account.member.r1t'), text: t('account.member.r1') },
    { icon: Ticket, title: t('account.member.r2t'), text: t('account.member.r2') },
    { icon: Truck, title: t('account.member.r3t'), text: t('account.member.r3') },
    { icon: RefreshCcw, title: t('account.member.r4t'), text: t('account.member.r4') },
  ];

  return (
    <div>
      <SectionHeader title={t('account.member.title')} />

      <div className="lg:hidden mb-6"><MembershipCard /></div>

      <h3 className="text-[12px] sm:text-sm font-semibold text-[#111] mb-3">{t('account.member.tiers')}</h3>
      {membershipLoading || !m ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[76px] rounded-2xl bg-white border border-[#EDEDED] animate-pulse" />)}</div>
      ) : (
        <Ladder tiers={m.tiers} current={m.tier} spend={m.spend} />
      )}

      <h3 className="mt-8 text-[12px] sm:text-sm font-semibold text-[#111] mb-3">{t('account.member.perks')}</h3>
      <Card className="divide-y divide-[#EFEFEF]">
        {rules.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-4 p-5">
            <span className="h-10 w-10 shrink-0 rounded-full bg-[#F5F5F5] flex items-center justify-center">
              <Icon size={18} strokeWidth={1.5} className="text-[#111]" />
            </span>
            <div>
              <p className="text-[12px] sm:text-sm font-medium text-[#111]">{title}</p>
              <p className="mt-0.5 text-[12px] sm:text-[13px] leading-relaxed text-[#6B6B6B]">{text}</p>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
