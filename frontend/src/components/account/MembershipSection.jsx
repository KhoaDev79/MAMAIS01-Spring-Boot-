"use client";
import { useEffect } from 'react';
import { Check, Truck, BadgePercent, Ticket, RefreshCcw } from 'lucide-react';
import { formatVND } from '@/utils/formatCurrency';
import { useAccount } from './AccountContext';
import { Card, SectionHeader } from './AccountShell';
import MembershipCard, { TierBadge } from './MembershipCard';
import { tierStyle } from './accountConfig';

const pct = (n) => `${+Number(n).toFixed(1)}%`;

function Ladder({ tiers, current, spend }) {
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
                <p className="text-[15px] font-semibold tracking-tight">{t.name}</p>
                {isCurrent && <span className="h-5 px-2 rounded-full bg-white text-[#111] text-[11px] font-semibold leading-5">Hạng của bạn</span>}
              </div>
              <p className={`mt-0.5 text-[13px] ${isCurrent ? 'text-white/70' : 'text-[#6B6B6B]'}`}>
                Tổng chi tiêu từ <span className="tabular-nums">{formatVND(t.minSpend)}</span>
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className={`text-xl font-semibold tabular-nums ${isCurrent ? 'text-white' : 'text-[#111]'}`}>−{pct(t.discountPercent)}</p>
              <p className={`text-[11px] ${isCurrent ? 'text-white/60' : 'text-[#9E9E9E]'}`}>mọi đơn hàng</p>
            </div>
            {reached && !isCurrent && (
              <span className="absolute -top-1.5 -left-1.5 h-5 w-5 rounded-full bg-[#16A34A] text-white flex items-center justify-center ring-2 ring-white" aria-label="Đã đạt">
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
  useEffect(() => { document.title = 'Khách hàng thân thiết — MAMAIS01'; }, []);

  const rules = [
    { icon: BadgePercent, title: 'Giảm giá tự động', text: 'Đạt hạng là được giảm % trên tiền hàng cho mọi đơn đặt sau đó, không cần nhập mã.' },
    { icon: Ticket, title: 'Chỉ áp ưu đãi cao nhất', text: 'Ưu đãi thành viên không cộng dồn với mã giảm giá. Hệ thống tự chọn khoản giảm nhiều tiền hơn; mã không được dùng sẽ không bị trừ lượt.' },
    { icon: Truck, title: 'Cách tính tổng chi tiêu', text: 'Cộng tiền hàng (sau giảm giá, không tính phí ship) của các đơn đã giao thành công và đã thanh toán.' },
    { icon: RefreshCcw, title: 'Cập nhật liên tục', text: 'Đơn đang xử lý được cộng khi giao thành công. Đơn hủy hoặc hoàn tiền không được tính.' },
  ];

  return (
    <div>
      <SectionHeader title="Khách hàng thân thiết" />

      <div className="lg:hidden mb-6"><MembershipCard /></div>

      <h3 className="text-sm font-semibold text-[#111] mb-3">Các hạng thành viên</h3>
      {membershipLoading || !m ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[76px] rounded-2xl bg-white border border-[#EDEDED] animate-pulse" />)}</div>
      ) : (
        <Ladder tiers={m.tiers} current={m.tier} spend={m.spend} />
      )}

      <h3 className="mt-8 text-sm font-semibold text-[#111] mb-3">Quyền lợi & cách tính</h3>
      <Card className="divide-y divide-[#EFEFEF]">
        {rules.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex gap-4 p-5">
            <span className="h-10 w-10 shrink-0 rounded-full bg-[#F5F5F5] flex items-center justify-center">
              <Icon size={18} strokeWidth={1.5} className="text-[#111]" />
            </span>
            <div>
              <p className="text-sm font-medium text-[#111]">{title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[#6B6B6B]">{text}</p>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
