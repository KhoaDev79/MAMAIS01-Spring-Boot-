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
import { carrierName, canPrintLabel, codAmount, fullAddress, maskPhone, sortCode } from '@/utils/shipping';
import { SHOP_INFO } from '@/content/shopInfo';

/** Tối đa tem mỗi lần in (khớp giới hạn tạo vận đơn hàng loạt). */
const MAX_LABELS = 50;
/** Số món in trên tem; còn lại gộp "+n món khác" để tem không tràn. */
const MAX_ITEMS = 5;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

/** Mã vạch Code128 (shipper / kho quét). Vẽ thẳng vào SVG, không qua state. */
function Barcode({ value, height = 60, className = 'lbl-barcode' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) {
      JsBarcode(ref.current, value, { format: 'CODE128', width: 2, height, margin: 0, displayValue: false });
      // Kéo giãn đều theo chiều ngang cho hết bề rộng tem (vạch to hơn → máy quét dễ đọc; tỉ lệ các vạch giữ nguyên)
      ref.current.setAttribute('preserveAspectRatio', 'none');
    }
  }, [value, height]);
  return <svg ref={ref} className={className} role="img" aria-label={`Mã vạch ${value}`} />;
}

/** QR mở trang tra cứu đơn của shop. */
function QrCode({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) QRCode.toCanvas(ref.current, value, { margin: 0, width: 240, errorCorrectionLevel: 'M' }).catch(() => {});
  }, [value]);
  return <canvas ref={ref} className="lbl-qr" aria-label="QR tra cứu đơn hàng" />;
}

/**
 * 1 tem 100×150 mm, bố cục theo tem hãng vận chuyển: hãng + mã phân loại tuyến → mã vạch vận đơn → người gửi /
 * người nhận (SĐT che giữa) → tiền thu hộ + QR → hàng hóa + khối lượng → chỉ dẫn giao → mã đơn shop + chữ ký người nhận.
 */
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
          <p className="lbl-tiny">Ngày gửi {formatDate(order.shippedAt || order.createdAt)}</p>
        </div>
        <div className="lbl-sort" title="Mã phân loại tuyến">{sortCode(info)}</div>
      </header>

      <div className="lbl-barcode-box">
        <Barcode value={order.trackingNumber} />
        <p className="lbl-tracking">{order.trackingNumber}</p>
      </div>

      <div className="lbl-from">
        <span className="lbl-label">Từ</span>
        <span><strong>{SHOP_INFO.name}</strong> · {SHOP_INFO.phone} · {SHOP_INFO.address}</span>
      </div>

      <div className="lbl-block lbl-to">
        <p className="lbl-label">Đến</p>
        <p className="lbl-name">{info.fullName} <span className="lbl-phone">{maskPhone(info.phone)}</span></p>
        <p className="lbl-address">{fullAddress(info)}</p>
      </div>

      <div className="lbl-cod-row">
        <div className="lbl-cod">
          <p className="lbl-label">Tiền thu người nhận</p>
          <p className="lbl-cod-amount">{formatVND(cod)}</p>
          <p className="lbl-tiny">{cod > 0 ? 'Thu hộ (COD) khi giao hàng' : 'Đã thanh toán — không thu tiền'}</p>
        </div>
        <div className="lbl-qr-box">
          <QrCode value={trackUrl} />
          <p className="lbl-tiny">Tra cứu đơn</p>
        </div>
      </div>

      <div className="lbl-block lbl-items">
        <div className="lbl-items-head">
          <p className="lbl-label">Nội dung hàng ({totalQty} món)</p>
          <p className="lbl-weight">KL: ........ kg</p>
        </div>
        {/* 1 đoạn, tối đa 2 dòng ("…" nếu dài) — tem không bao giờ bị cắt ngang chữ */}
        <p className="lbl-items-text">
          {shown.map((it) => `${it.qty}× ${it.name}${it.size && it.size !== 'ONE SIZE' ? ` (${it.size})` : ''}`).join(' · ')}
          {items.length > shown.length ? ` · +${items.length - shown.length} món khác` : ''}
        </p>
        {info.note && <p className="lbl-note"><strong>Ghi chú:</strong> {info.note}</p>}
      </div>

      <div className="lbl-instruction">{SHOP_INFO.deliveryNote}</div>

      <footer className="lbl-foot">
        <div className="lbl-order">
          <p className="lbl-label">Mã đơn shop</p>
          <Barcode value={code.replace(/^#/, '')} height={30} className="lbl-barcode-sm" />
          <p className="lbl-order-code">{code}</p>
        </div>
        <div className="lbl-sign">
          <p className="lbl-label">Chữ ký người nhận</p>
          <p className="lbl-tiny">Đã nhận hàng nguyên vẹn</p>
        </div>
      </footer>
      <p className="lbl-sim">Vận đơn mô phỏng · đồ án MAMAIS01</p>
    </section>
  );
}

const CSS = `
.lbl-sheet { padding: 24px 0; background: #f5f5f5; min-height: 100vh; }
.lbl { width: 100mm; height: 150mm; box-sizing: border-box; padding: 3.5mm 4mm 2.5mm; margin: 0 auto 8mm; background: #fff;
  color: #000; font-family: Arial, Helvetica, sans-serif; font-size: 8.5pt; line-height: 1.25; display: flex; flex-direction: column;
  gap: 1.6mm; overflow: hidden; box-shadow: 0 1px 4px rgba(0,0,0,.15); }
.lbl p { margin: 0; }
.lbl-label { display: block; font-size: 6.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; color: #000; }
.lbl-tiny { font-size: 6.5pt; color: #222; }
.lbl-head { display: flex; justify-content: space-between; align-items: center; gap: 2mm; }
.lbl-carrier { font-size: 15pt; font-weight: 900; letter-spacing: -.2px; line-height: 1; margin-bottom: .8mm !important; }
.lbl-sort { background: #000; color: #fff; font-size: 17pt; font-weight: 900; letter-spacing: .5px; padding: 1mm 2.5mm; line-height: 1.1; white-space: nowrap; }
.lbl-barcode-box { text-align: center; border-top: .5mm solid #000; padding-top: 1.6mm; }
.lbl-barcode { width: 100%; height: 12mm; display: block; }
.lbl-tracking { font-family: Menlo, Consolas, monospace; font-size: 12pt; font-weight: 700; letter-spacing: 1.5px; margin-top: .6mm !important; }
.lbl-from { font-size: 7pt; border-top: .3mm solid #000; padding-top: 1.2mm; display: flex; gap: 1.5mm; align-items: baseline; }
.lbl-from span:last-child { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; min-width: 0; }
.lbl-block { border: .3mm solid #000; padding: 1.3mm 2mm; }
.lbl-to { border-width: .5mm; }
.lbl-name { font-size: 11.5pt; font-weight: 800; margin-top: .4mm !important; }
.lbl-phone { font-family: Menlo, Consolas, monospace; font-weight: 700; font-size: 10pt; margin-left: 1.5mm; }
.lbl-address { font-size: 10pt; font-weight: 700; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.lbl-cod-row { display: flex; gap: 2mm; align-items: stretch; flex-shrink: 0; }
.lbl-cod { flex: 1; border: .5mm solid #000; padding: 1.3mm 2mm; display: flex; flex-direction: column; justify-content: center; }
.lbl-cod-amount { font-size: 18pt; font-weight: 900; line-height: 1.1; }
.lbl-qr-box { width: 19mm; text-align: center; }
.lbl-qr { width: 17mm !important; height: 17mm !important; display: block; margin: 0 auto .5mm; }
.lbl-items { flex: 1 0 auto; }
.lbl-items-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: .6mm; }
.lbl-weight { font-size: 7.5pt; font-weight: 700; }
.lbl-items-text { font-size: 8pt; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lbl-note { font-size: 7.5pt; margin-top: .8mm !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lbl-instruction { background: #000; color: #fff; text-align: center; font-size: 9.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: .5px; padding: 1.2mm; }
.lbl-foot { display: flex; gap: 2mm; height: 16mm; flex-shrink: 0; }
.lbl-order { width: 42mm; display: flex; flex-direction: column; }
.lbl-barcode-sm { width: 100%; height: 7mm; display: block; margin-top: .5mm; }
.lbl-order-code { font-family: Menlo, Consolas, monospace; font-size: 8pt; font-weight: 700; margin-top: .4mm !important; }
.lbl-sign { flex: 1; border: .3mm solid #000; padding: 1mm 2mm; display: flex; flex-direction: column; justify-content: space-between; }
.lbl-sim { font-size: 5.5pt; color: #555; text-align: center; }
@media print {
  @page { size: 100mm 150mm; margin: 0; }
  html, body { background: #fff !important; }
  .lbl-sheet { padding: 0; background: #fff; min-height: 0; }
  .lbl { margin: 0; box-shadow: none; break-after: page; page-break-after: always; }
  .lbl:last-child { break-after: auto; page-break-after: auto; }
  .lbl-sort, .lbl-instruction { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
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
