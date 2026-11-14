/**
 * Kiến thức về shop mà chatbot được phép dùng để trả lời.
 *
 * CHỦ SHOP CẬP NHẬT FILE NÀY khi chính sách thay đổi.
 * Mục nào để `null` thì bot sẽ KHÔNG tự đoán mà hướng khách liên hệ shop.
 */
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '@/utils/constants';
import { formatVND } from '@/utils/formatCurrency';

export const SHOP_CONTACT = {
  email: 'CONTACT@MAMAIS01.COM',
  hotline: '+84 387 466 222',
  hotlineHref: 'tel:+84387466222',
  messenger: 'https://www.facebook.com/minh.khoa.908020/',
  contactPage: '/contact',
};

export const SHOP_POLICIES = {
  shipping: `Phí vận chuyển ${formatVND(SHIPPING_FEE)}/đơn. MIỄN PHÍ vận chuyển cho đơn có tiền hàng (sau khi trừ mã giảm giá) từ ${formatVND(FREE_SHIPPING_THRESHOLD)}.`,
  payment: 'Thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng.',
  orderStatuses:
    'Trạng thái đơn: Chờ xác nhận (pending) → Đã xác nhận (confirmed) → Đang giao (shipping) → Hoàn thành (completed); hoặc Đã hủy (cancelled).',
  cancellation:
    'Đơn chỉ có thể hủy khi đang ở trạng thái Chờ xác nhận hoặc Đã xác nhận. Khách muốn hủy đơn hãy liên hệ shop qua hotline/Messenger kèm mã đơn.',
  orderTracking:
    'Khách đã đăng nhập xem đơn tại trang "Đơn hàng của tôi" (/orders). Khách chưa đăng nhập có thể tra cứu bằng mã đơn (8 ký tự, ví dụ #ABCD1234) + số điện thoại đặt hàng.',
  coupon: 'Mã giảm giá nhập ở bước thanh toán (/checkout). Mỗi mã có thể có giá trị đơn tối thiểu, hạn dùng và giới hạn lượt dùng.',
  productCondition:
    'Một số sản phẩm có ghi tình trạng (condition), ví dụ "New 100% (còn nguyên tag)" hoặc "Like new 99%". Luôn báo tình trạng cho khách nếu sản phẩm có ghi.',

  // ===== Chưa có thông tin — chủ shop điền vào khi có =====
  returnPolicy: null,   // ví dụ: 'Đổi size trong 7 ngày, sản phẩm còn tag...'
  deliveryTime: null,   // ví dụ: 'Nội thành 1-2 ngày, tỉnh 3-5 ngày'
  openingHours: null,   // ví dụ: '9:00 - 21:00 hằng ngày'
  storeAddress: null,
};

export function buildPolicyText() {
  const known = Object.entries(SHOP_POLICIES)
    .filter(([, value]) => value)
    .map(([, value]) => `- ${value}`)
    .join('\n');
  const unknown = Object.entries(SHOP_POLICIES)
    .filter(([, value]) => !value)
    .map(([key]) => key)
    .join(', ');
  return { known, unknown };
}
