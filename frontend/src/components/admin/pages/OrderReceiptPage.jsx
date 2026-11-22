"use client";
import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { Printer } from 'lucide-react';
import Spinner from '@/components/ui/Spinner';
import Logo from '@/components/ui/Logo';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getOrderByIdAPI } from '@/api/orderApi';
import { formatDate } from '@/utils/formatCurrency';
import { orderCode } from '@/utils/orderCode';
import { amountInWords, canPrintReceipt, paymentName, receiptLines } from '@/utils/receipt';
import { RECEIPT_POLICY } from '@/content/helpContent';
import { SHOP_INFO } from '@/content/shopInfo';

/** Tối đa hóa đơn mỗi lần in. */
const MAX_RECEIPTS = 50;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
/** Số tiền trên hóa đơn: 1.234.000đ — đơn vị "đ" chữ nhỏ hơn số để cột gọn, dễ đọc. `minus`: khoản giảm (-). */
const Money = ({ n, minus = false }) => (
  <>{minus ? '-' : ''}{Math.round(Number(n) || 0).toLocaleString('vi-VN')}<span className="rc-cur">đ</span></>
);

const Row = ({ label, value, strong = false, className = '' }) => (
  <div className={`rc-row ${strong ? 'rc-strong' : ''} ${className}`}>
    <span>{label}</span>
    <span className="rc-num">{value}</span>
  </div>
);

/** 1 hóa đơn bán hàng khổ 80 mm, dài theo nội dung. */
function Receipt({ order, page }) {
  const info = order.shippingInfo || {};
  const r = receiptLines(order);

  return (
    <section className="rc" style={{ page }}>
      <header className="rc-center">
        <div className="rc-logo"><Logo variant="dark" size="inherit" /></div>
        <p className="rc-small">{SHOP_INFO.address}</p>
        <p className="rc-small">Hotline {SHOP_INFO.phone} · {SHOP_INFO.email}</p>
      </header>

      <div className="rc-sep" />
      <p className="rc-title">HÓA ĐƠN BÁN HÀNG</p>
      <Row label="Số HĐ" value={orderCode(order)} />
      <Row label="Ngày" value={formatDate(order.createdAt)} />
      <Row label="Khách hàng" value={info.fullName || 'Khách lẻ'} />
      {info.phone && <Row label="Điện thoại" value={info.phone} />}

      <div className="rc-sep" />
      {/* Bảng hàng 4 cột thẳng hàng: Sản phẩm | SL | Đơn giá | T.Tiền — tên sản phẩm 1 dòng riêng phía trên, size ở cột đầu */}
      <div className="rc-grid rc-head"><span>Sản phẩm</span><span className="rc-c">SL</span><span className="rc-r">Đơn giá</span><span className="rc-r">T.Tiền</span></div>
      {r.items.map((it, i) => (
        <div key={i} className="rc-item">
          <p className="rc-item-name">{it.name}</p>
          <div className="rc-grid rc-item-line">
            <span>{it.size ? `Size ${it.size}` : ''}</span>
            <span className="rc-c">{it.qty}</span>
            <span className="rc-r"><Money n={it.price} /></span>
            <span className="rc-r"><Money n={it.amount} /></span>
          </div>
        </div>
      ))}

      <div className="rc-sep" />
      <Row label={`Tổng tiền hàng (${r.qty} SP)`} value={<Money n={r.subtotal} />} />
      {r.couponDiscount > 0 && <Row label={`Giảm giá${r.couponCode ? ` (mã ${r.couponCode})` : ''}`} value={<Money n={r.couponDiscount} minus />} />}
      {r.memberDiscount > 0 && <Row label={`Ưu đãi thành viên${r.memberTier ? ` (${r.memberTier})` : ''}`} value={<Money n={r.memberDiscount} minus />} />}
      {/* Mua tại cửa hàng: không có phí vận chuyển — chỉ hiện khi đơn thật sự có phí để cộng tiền vẫn khớp tổng */}
      {r.shipping > 0 && <Row label="Phí vận chuyển" value={<Money n={r.shipping} />} />}
      <div className="rc-sep rc-sep-strong" />
      <Row label="TỔNG CỘNG" value={<Money n={r.total} />} strong className="rc-total" />
      <p className="rc-words">Bằng chữ: {amountInWords(r.total)}</p>
      <div className="rc-sep rc-sep-strong" />

      <Row label="Hình thức TT" value={paymentName(order.paymentMethod)} />
      <Row label="Đã thanh toán" value={<Money n={r.paid ? r.total : 0} />} />
      {r.due > 0 && <Row label="Còn phải thu" value={<Money n={r.due} />} strong />}
      {info.note && <p className="rc-note"><span className="rc-label">Ghi chú:</span> {info.note}</p>}

      <div className="rc-sep" />
      <p className="rc-policy-title">CHÍNH SÁCH ĐỔI TRẢ</p>
      <ul className="rc-policy">{RECEIPT_POLICY.map((l) => <li key={l}>{l}</li>)}</ul>

      <div className="rc-sep" />
      <p className="rc-thanks rc-center">Cảm ơn quý khách!</p>
    </section>
  );
}

/*
 * Giấy in nhiệt 80 mm: vùng in ~72 mm → khổ 80 mm, lề trong 4 mm. Chiều dài = đúng nội dung từng hóa đơn: trình duyệt không
 * hiểu "80mm × tự động" (rơi về khổ Letter / A4) nên trang ĐO chiều cao thật của mỗi hóa đơn rồi khai báo khổ riêng cho nó
 * (@page có tên, xem PageSizes).
 * Chữ đen đậm vừa phải (máy in nhiệt in màu xám nhạt không rõ) — không dùng màu xám nhạt.
 */
const CSS = `
.rc-sheet { padding: 24px 0; background: #f0f0f0; min-height: 100vh; }
.rc { width: 80mm; box-sizing: border-box; padding: 5mm 4mm 7mm; margin: 0 auto 8mm; background: #fff; color: #000;
  font-family: Arial, Helvetica, sans-serif; font-size: 9pt; line-height: 1.35; box-shadow: 0 1px 4px rgba(0,0,0,.15); }
.rc p { margin: 0; }
.rc-center { text-align: center; }
.rc-logo { font-size: 30px; display: flex; justify-content: center; margin-bottom: 2mm; }
.rc-small { font-size: 7.5pt; }
.rc-title { text-align: center; font-weight: 700; font-size: 11pt; letter-spacing: .5px; margin: 1mm 0 1.5mm !important; }
.rc-label { font-weight: 700; }
.rc-sep { border-top: 1px dashed #000; margin: 2.2mm 0; }
.rc-sep-strong { border-top: 1.5px solid #000; margin: 1.5mm 0; }
.rc-row { display: flex; justify-content: space-between; align-items: baseline; gap: 3mm; }
.rc-row > span:first-child { min-width: 0; }
.rc-num { font-variant-numeric: tabular-nums; white-space: nowrap; text-align: right; }
.rc-cur { font-size: .78em; margin-left: .3mm; }
.rc-strong { font-weight: 700; }
.rc-grid { display: grid; grid-template-columns: 1fr 6mm 19mm 20mm; column-gap: 1.5mm; align-items: baseline; }
.rc-c { text-align: center; font-variant-numeric: tabular-nums; }
.rc-r { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.rc-head { font-weight: 700; font-size: 7.5pt; text-transform: uppercase; padding-bottom: 1mm; margin-bottom: 1.5mm; border-bottom: 1px solid #000; }
.rc-item { margin-bottom: 1.8mm; }
.rc-item:last-child { margin-bottom: 0; }
.rc-item-name { font-weight: 600; }
.rc-item-line { font-size: 8.5pt; }
.rc-total { font-size: 10pt; }
.rc-note { margin-top: 1.5mm !important; }
.rc-words { font-size: 8pt; font-style: italic; margin-top: .8mm !important; }
.rc-policy-title { font-weight: 700; font-size: 8.5pt; text-align: center; margin-bottom: 1mm !important; }
.rc-policy { font-size: 7.5pt; margin: 0; padding-left: 3.2mm; list-style: disc; }
.rc-policy li { margin-bottom: .4mm; }
.rc-thanks { font-weight: 700; font-size: 10pt; }
@media print {
  @page { size: 80mm 200mm; margin: 0; } /* dự phòng — bị thay bằng khổ đo được của từng hóa đơn */
  html, body { background: #fff !important; }
  /* Chỉ in hóa đơn: ẩn mọi thứ không chứa hóa đơn (menu admin, nút chat, banner cookie…) và bỏ chiều cao tối thiểu
     "cao bằng màn hình" của các khung bọc ngoài — nếu không, phần trắng thừa bị đẩy sang trang giấy thứ 2. */
  :has(> .rc-sheet), :has(.rc-sheet) { min-height: 0 !important; height: auto !important; margin: 0 !important; padding: 0 !important; }
  :has(.rc-sheet) > :not(:has(.rc-sheet)):not(.rc-sheet), .rc-sheet > :not(.rc) { display: none !important; }
  .rc-sheet { padding: 0; background: #fff; min-height: 0; }
  .rc { margin: 0; box-shadow: none; break-after: page; page-break-after: always; }
  .rc:last-child { break-after: auto; page-break-after: auto; }
}
`;

/**
 * Khổ giấy riêng cho từng hóa đơn: 80 mm × chiều dài nội dung (đo sau khi vẽ xong).
 * Ghi thẳng vào thẻ <style> (không qua state) — mỗi hóa đơn dùng 1 @page có tên rc0, rc1…
 */
function PageSizes({ count }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !count) return undefined;
    const measure = () => {
      const pxToMm = 25.4 / 96;
      el.textContent = [...document.querySelectorAll('section.rc')].map((rc, i) =>
        `@page rc${i} { size: 80mm ${Math.ceil(rc.offsetHeight * pxToMm) + 1}mm; margin: 0; }`).join('\n');
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined; // trình duyệt cũ: đo 1 lần là đủ
    const ro = new ResizeObserver(measure);
    document.querySelectorAll('section.rc').forEach((rc) => ro.observe(rc));
    return () => ro.disconnect();
  }, [count]);
  return <style ref={ref} />;
}

/**
 * Trang in hóa đơn bán hàng: /admin/orders/receipts?ids=a,b,c — mỗi đơn 1 hóa đơn khổ giấy nhiệt 80 mm (dài theo nội dung).
 * In bằng hộp thoại in của trình duyệt (máy in hóa đơn, hoặc "Lưu dưới dạng PDF"). Đơn đã hủy bị bỏ qua.
 */
export default function OrderReceiptPage() {
  const params = useSearchParams();
  const idsKey = params.get('ids') || '';

  const load = useCallback(async () => {
    const ids = [...new Set(idsKey.split(',').map((s) => s.trim()).filter((s) => OBJECT_ID.test(s)))].slice(0, MAX_RECEIPTS);
    const settled = await Promise.allSettled(ids.map((id) => getOrderByIdAPI(id)));
    const printable = [];
    const skipped = [];
    settled.forEach((r, i) => {
      const order = r.status === 'fulfilled' ? r.value.data?.order : null;
      if (!order) skipped.push({ code: `#${ids[i].slice(-8).toUpperCase()}`, reason: 'không tải được đơn' });
      else if (!canPrintReceipt(order)) skipped.push({ code: orderCode(order), reason: 'đơn đã hủy' });
      else printable.push(order);
    });
    return { orders: printable, skipped, requested: ids.length };
  }, [idsKey]);
  const { data, isLoading } = useAsyncData(load);

  useEffect(() => {
    document.title = 'In hóa đơn — Admin';
  }, []);

  const orders = data?.orders ?? [];
  const skipped = data?.skipped ?? [];

  return (
    <div className="rc-sheet">
      <style>{CSS}</style>
      <div className="print:hidden max-w-xl mx-auto mb-6 px-4 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-sm uppercase tracking-normal font-semibold text-[#111]">
            In hóa đơn bán hàng {data ? `(${orders.length})` : ''}
          </h1>
          <button type="button" onClick={() => window.print()} disabled={isLoading || !orders.length}
            className="inline-flex items-center gap-2 text-xs uppercase tracking-normal font-medium px-4 py-2 text-white bg-black hover:bg-black/80 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed">
            <Printer size={14} /> In / Lưu PDF
          </button>
        </div>
        <p className="text-xs text-[#6B6B6B]">
          Khổ giấy 80 mm (giấy in nhiệt), lề: không, tỉ lệ 100%. Muốn file PDF: chọn máy in &quot;Lưu dưới dạng PDF&quot;.
        </p>
        {skipped.length > 0 && (
          <div className="text-xs text-[#92400E] bg-[#FEF6E7] px-3 py-2 space-y-0.5">
            <p className="font-medium">Bỏ qua {skipped.length} đơn:</p>
            {skipped.map((s) => <p key={s.code}>{s.code} — {s.reason}</p>)}
          </div>
        )}
        {data && data.requested === 0 && <p className="text-xs text-[#6B6B6B]">Chưa chọn đơn nào để in.</p>}
      </div>

      {isLoading && !data ? (
        <div className="flex justify-center py-20 print:hidden"><Spinner size="lg" /></div>
      ) : (
        <>
          <PageSizes count={orders.length} />
          {orders.map((o, i) => <Receipt key={o._id} order={o} page={`rc${i}`} />)}
        </>
      )}
    </div>
  );
}
