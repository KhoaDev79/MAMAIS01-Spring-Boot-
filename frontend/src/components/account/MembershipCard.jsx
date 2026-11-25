"use client";
import { useT } from '@/i18n/LanguageProvider';
import { Star } from 'lucide-react';
import useAuthStore from '@/store/useAuthStore';
import Logo from '@/components/ui/Logo';
import { formatVND } from '@/utils/formatCurrency';
import { useAccount } from './AccountContext';
import { tierStyle } from './accountConfig';

/** Huy hiệu hạng: đồng tiền kim loại theo màu hạng (ngôi sao); hạng MAMAIS01 là chữ "M"; chưa có hạng là vòng viền trắng. */
export function TierBadge({ tier, size = 40 }) {
  const style = tierStyle(tier);
  const top = tier?.code === 'MAMAIS01';
  return (
    <span
      className="inline-flex items-center justify-center rounded-full shrink-0"
      style={{
        width: size,
        height: size,
        border: `1.5px solid ${style.ring}`,
        background: style.badge,
        boxShadow: tier ? '0 2px 8px rgba(0,0,0,0.35), inset 0 1px 1px rgba(255,255,255,0.6)' : 'none',
      }}
      aria-hidden="true"
    >
      {top
        ? <span className="font-black" style={{ color: style.icon, fontSize: size * 0.45, letterSpacing: '-0.04em' }}>M</span>
        : <Star size={size * 0.45} strokeWidth={1.5} color={style.icon} fill={tier ? style.icon : 'none'} />}
    </span>
  );
}

function CardSkeleton() {
  const { t } = useT();
  return (
    <div className="rounded-2xl bg-[#1A1A1A] p-5 h-[232px] animate-pulse" aria-busy="true" aria-label={t('account.member.loading')}>
      <div className="flex justify-between">
        <div className="h-3 w-32 rounded bg-white/10" />
        <div className="h-10 w-10 rounded-full bg-white/10" />
      </div>
      <div className="h-5 w-40 rounded bg-white/10 mt-3" />
      <div className="mt-5 rounded-xl bg-white/[0.06] p-4 space-y-3">
        <div className="h-3 w-20 rounded bg-white/10" />
        <div className="h-6 w-36 rounded bg-white/10" />
        <div className="h-1.5 w-full rounded bg-white/10" />
      </div>
    </div>
  );
}

/**
 * Thẻ thành viên (spec mục 4): nền đen, tên khách, tổng chi tiêu, thanh tiến độ trong khoảng hạng hiện tại → hạng kế.
 * Hạng cao nhất (mã MAMAIS01, tên hiển thị MAMAÉ): thẻ đặc biệt — viền ánh kim, logo MAMAÉ Atelier lớn mờ làm họa tiết,
 * không còn thanh tiến độ.
 */
export default function MembershipCard() {
  const user = useAuthStore((s) => s.user);
  const { membership: m, membershipLoading, membershipError, reloadMembership } = useAccount();
  const { t } = useT();

  if (membershipLoading) return <CardSkeleton />;

  const tier = m?.tier || null;
  const next = m?.nextTier || null;
  const style = tierStyle(tier);
  const top = tier?.code === 'MAMAIS01';
  const progress = Math.min(100, Math.max(0, m?.progressPercent ?? 0));

  const card = (
    <div
      className="relative overflow-hidden rounded-2xl text-white bg-[#111] transition-[background] duration-500"
      style={{ backgroundImage: style.card }}
    >
      {/* Ánh kim chéo cho thẻ đã có hạng */}
      {tier && !top && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.10) 45%, transparent 60%)' }} />
      )}
      {/* Họa tiết */}
      {top ? (
        <span aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-4 select-none"
          style={{ fontSize: 88, opacity: 0.06 }}>
          <Logo variant="light" size="inherit" />
        </span>
      ) : (
        <svg aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 opacity-[0.07]" width="220" height="220" viewBox="0 0 220 220" fill="none">
          <circle cx="110" cy="110" r="108" stroke="white" />
          <circle cx="110" cy="110" r="80" stroke="white" />
          <circle cx="110" cy="110" r="52" stroke="white" />
        </svg>
      )}

      <div className="relative p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {/*
              Logo cỡ 16px: chữ hoa "MAMAÉ" cao ~8.9px, chân chữ cách đáy hình ~1px.
              MEMBER 12px (chữ hoa cao ~8.8px — bằng chữ hoa của logo) đặt cùng đường chân chữ: canh theo baseline
              (baseline của logo = đáy hình) rồi nâng 1px cho khớp chân chữ "MAMAÉ".
            */}
            <p className="flex items-baseline gap-2">
              <Logo variant="light" size="inherit" className="text-[12px] sm:text-[16px]" />
              <span className="text-[12px] leading-none font-semibold uppercase tracking-[0.06em] text-white/70 -translate-y-px">Member</span>
            </p>
            <p className="mt-2 text-[12px] sm:text-lg font-semibold truncate" title={user?.name}>{user?.name || t('account.member.guest')}</p>
          </div>
          <TierBadge tier={tier} />
        </div>

        <div className="mt-4 rounded-xl p-4 backdrop-blur-[2px]" style={{ background: tier && !top ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}>
          <p className="text-xs text-white/60">{t('account.member.spend')}</p>
          <p className="mt-0.5 text-[14px] sm:text-xl font-semibold tabular-nums tracking-tight">
            {membershipError && !m ? '—' : formatVND(m?.spend ?? 0)}
          </p>

          {membershipError && !m ? (
            <button type="button" onClick={reloadMembership} className="mt-2 text-xs underline underline-offset-2 text-white/80 hover:text-white">
              {t('account.member.loadFail')}
            </button>
          ) : top ? (
            <p className="mt-3 text-[12px] sm:text-[13px] leading-relaxed text-white/80">
              {t('account.member.top')}
            </p>
          ) : (
            <>
              <div className="mt-3 flex items-center gap-2.5">
                <div
                  className="relative h-1.5 flex-1 rounded-full bg-white/20 overflow-hidden"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                  aria-label={next ? t('account.member.progressTo', { name: next.name }) : t('account.member.progress')}
                >
                  <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out" style={{ width: `${progress}%`, background: tierStyle(next).bar }} />
                </div>
                {next && <TierBadge tier={next} size={22} />}
              </div>
              <p className="mt-3 text-[12px] sm:text-[13px] leading-relaxed text-white/75">
                {next && <>{t('account.member.remainPre')} <b className="text-white tabular-nums">{formatVND(m.remaining)}</b> {t('account.member.remainMid')} <b className="text-white">{next.name}</b></>}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div>
      {top ? (
        // Viền ánh kim cho hạng cao nhất
        <div className="rounded-[18px] p-[1.5px]" style={{ background: 'linear-gradient(135deg,#FFFFFF 0%,#8A8A8A 35%,#F2F2F2 55%,#6E6E6E 80%,#FFFFFF 100%)' }}>
          {card}
        </div>
      ) : card}
    </div>
  );
}
