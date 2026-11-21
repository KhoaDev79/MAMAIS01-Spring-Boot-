"use client";
import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { Printer } from 'lucide-react';
import Spinner from '@/components/ui/Spinner';
import { useAsyncData } from '@/hooks/useAsyncData';
import { getOrderByIdAPI } from '@/api/orderApi';
import { formatVND, formatDate } from '@/utils/formatCurrency';
import { orderCode } from '@/utils/orderCode';
import { carrierName, canPrintLabel, codAmount, fullAddress } from '@/utils/shipping';
import { SHOP_INFO } from '@/content/shopInfo';

/** Tối đa tem mỗi lần in (khớp giới hạn tạo vận đơn hàng loạt). */
const MAX_LABELS = 50;
/** Số món in trên tem; còn lại gộp "+n món khác" để tem không tràn. */
const MAX_ITEMS = 5;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

/** Mã vạch Code128 của mã vận đơn (shipper quét). Vẽ thẳng vào SVG, không qua state. */
function Barcode({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) {
      JsBarcode(ref.current, value, { format: 'CODE128', width: 2, height: 60, margin: 0, displayValue: false });
    }
  }, [value]);
  return <svg ref={ref} className="lbl-barcode" role="img" aria-label={`Mã vạch ${value}`} />;
}

/** QR mở trang tra cứu đơn của shop. */
function QrCode({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) QRCode.toCanvas(ref.current, value, { margin: 0, width: 240, errorCorrectionLevel: 'M' }).catch(() => {});
  }, [value]);
  return <canvas ref={ref} className="lbl-qr" aria-label="QR tra cứu đơn hàng" />;
}

/** 1 tem 100×150 mm. */
function Label({ order, origin }) {
  const info = order.shippingInfo || {};
  const code = orderCode(order);
  const cod = codAmount(order);
  const items = order.items || [];
  const shown = items.slice(0, MAX_ITEMS);
  const totalQty = items.reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
  const trackUrl = `${origin}/track-order?code=${encodeURIComponent(code)}`;

  return (
    <section className="lbl">
      <header className="lbl-head">
        <div>
          <p className="lbl-carrier">{carrierName(order.carrier) || 'SPX Express'}</p>
          <p className="lbl-sub">Vận đơn mô phỏng</p>
        </div>
        <div className="lbl-right">
          <p className="lbl-code">{code}</p>
          <p className="lbl-sub">{formatDate(order.shippedAt || order.createdAt)}</p>
        </div>
      </header>

      <div className="lbl-barcode-box">
        <Barcode value={order.trackingNumber} />
        <p className="lbl-tracking">{order.trackingNumber}</p>
      </div>

      <div className="lbl-block">
        <p className="lbl-label">Từ</p>
        <p><strong>{SHOP_INFO.name}</strong> · {SHOP_INFO.phone}</p>
        <p className="lbl-small">{SHOP_INFO.address}</p>
      </div>

      <div className="lbl-block lbl-to">
        <p className="lbl-label">Đến</p>
        <p className="lbl-name">{info.fullName} · {info.phone}</p>
        <p className="lbl-address">{fullAddress(info)}</p>
      </div>

      <div className="lbl-cod-row">
        <div className="lbl-cod">
          <p className="lbl-label">Tiền thu hộ (COD)</p>
          <p className="lbl-cod-amount">{formatVND(cod)}</p>
          {cod === 0 && <p className="lbl-small">Đã thanh toán — không thu tiền</p>}
        </div>
        <div className="lbl-qr-box">
          <QrCode value={trackUrl} />
          <p className="lbl-small">Tra cứu đơn</p>
        </div>
      </div>

      <div className="lbl-block lbl-items">
        <p className="lbl-label">Hàng hóa ({totalQty} món)</p>
        {shown.map((it, i) => (
          <p key={`${it.product}-${it.size}-${i}`} className="lbl-item">
            {it.qty}× {it.name}{it.size && it.size !== 'ONE SIZE' ? ` · Size ${it.size}` : ''}
          </p>
        ))}
        {items.length > shown.length && <p className="lbl-item">+{items.length - shown.length} món khác</p>}
      </div>

      {info.note && (
        <div className="lbl-block lbl-note">
          <p className="lbl-label">Ghi chú</p>
          <p>{info.note}</p>
        </div>
      )}
    </section>
  );
}

const CSS = `
.lbl-sheet { padding: 24px 0; background: #f5f5f5; min-height: 100vh; }
.lbl { width: 100mm; height: 150mm; box-sizing: border-box; padding: 4mm; margin: 0 auto 8mm; background: #fff;
  color: #000; font-family: Arial, Helvetica, sans-serif; font-size: 9pt; line-height: 1.3; display: flex; flex-direction: column;
  gap: 2mm; overflow: hidden; box-shadow: 0 1px 4px rgba(0,0,0,.15); }
.lbl p { margin: 0; }
.lbl-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 0.6mm solid #000; padding-bottom: 1.5mm; }
.lbl-carrier { font-size: 14pt; font-weight: 800; letter-spacing: .3px; }
.lbl-right { text-align: right; }
.lbl-code { font-size: 11pt; font-weight: 700; font-family: Menlo, Consolas, monospace; }
.lbl-sub, .lbl-small { font-size: 7pt; color: #333; }
.lbl-barcode-box { text-align: center; }
.lbl-barcode { width: 100%; height: 16mm; }
.lbl-tracking { font-family: Menlo, Consolas, monospace; font-size: 12pt; font-weight: 700; letter-spacing: 1px; }
.lbl-block { border: 0.3mm solid #000; padding: 1.5mm 2mm; }
.lbl-label { font-size: 6.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: #333; margin-bottom: .5mm !important; }
.lbl-name { font-size: 11pt; font-weight: 700; }
.lbl-address { font-size: 10pt; font-weight: 600; }
.lbl-cod-row { display: flex; gap: 2mm; }
.lbl-cod { flex: 1; border: 0.6mm solid #000; padding: 1.5mm 2mm; }
.lbl-cod-amount { font-size: 16pt; font-weight: 800; }
.lbl-qr-box { width: 22mm; text-align: center; }
.lbl-qr { width: 20mm !important; height: 20mm !important; }
.lbl-items { flex: 1; min-height: 0; overflow: hidden; }
.lbl-item { font-size: 8pt; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lbl-note p:last-child { font-size: 8pt; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
@media print {
  @page { size: 100mm 150mm; margin: 0; }
  html, body { background: #fff !important; }
  .lbl-sheet { padding: 0; background: #fff; min-height: 0; }
  .lbl { margin: 0; box-shadow: none; break-after: page; page-break-after: always; }
  .lbl:last-child { break-after: auto; page-break-after: auto; }
}
`;

/**
 * Trang in tem giao hàng: /admin/orders/labels?ids=a,b,c — mỗi đơn 1 tem 100×150 mm (A6, cỡ tem nhiệt), 1 tem / trang.
 * In bằng hộp thoại in của trình duyệt (chọn máy in, hoặc "Lưu dưới dạng PDF"). Đơn chưa có mã vận đơn / đã hủy bị bỏ qua.
 */
export default function ShippingLabelsPage() {
  const params = useSearchParams();
  const idsKey = params.get('ids') || '';

  const load = useCallback(async () => {
    const ids = [...new Set(idsKey.split(',').map((s) => s.trim()).filter((s) => OBJECT_ID.test(s)))].slice(0, MAX_LABELS);
    const settled = await Promise.allSettled(ids.map((id) => getOrderByIdAPI(id)));
    const printable = [];
    const skipped = [];
    settled.forEach((r, i) => {
      const order = r.status === 'fulfilled' ? r.value.data?.order : null;
      if (!order) skipped.push({ code: `#${ids[i].slice(-8).toUpperCase()}`, reason: 'không tải được đơn' });
      else if (!canPrintLabel(order)) {
        skipped.push({ code: orderCode(order), reason: order.orderStatus === 'cancelled' ? 'đơn đã hủy' : 'chưa có mã vận đơn' });
      } else printable.push(order);
    });
    return { orders: printable, skipped, requested: ids.length };
  }, [idsKey]);
  const { data, isLoading } = useAsyncData(load);

  useEffect(() => {
    document.title = 'In tem giao hàng — Admin';
  }, []);

  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const orders = data?.orders ?? [];
  const skipped = data?.skipped ?? [];

  return (
    <div className="lbl-sheet">
      <style>{CSS}</style>
      <div className="print:hidden max-w-xl mx-auto mb-6 px-4 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-sm uppercase tracking-normal font-semibold text-[#111]">
            In tem giao hàng {data ? `(${orders.length} tem)` : ''}
          </h1>
          <button type="button" onClick={() => window.print()} disabled={isLoading || !orders.length}
            className="inline-flex items-center gap-2 text-xs uppercase tracking-normal font-medium px-4 py-2 text-white bg-black hover:bg-black/80 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed">
            <Printer size={14} /> In / Lưu PDF
          </button>
        </div>
        <p className="text-xs text-[#6B6B6B]">
          Khổ giấy 100 × 150 mm (A6), lề: không, tỉ lệ 100%. Muốn file PDF: chọn máy in &quot;Lưu dưới dạng PDF&quot;.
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
        orders.map((o) => <Label key={o._id} order={o} origin={origin} />)
      )}
    </div>
  );
}
