/**
 * Kiến thức về shop mà chatbot được phép dùng để trả lời.
 *
 * CHỦ SHOP CẬP NHẬT FILE NÀY khi chính sách thay đổi.
 * Mục nào để `null` thì bot sẽ KHÔNG tự đoán mà hướng khách liên hệ shop.
 */

export const SHOP_CONTACT = {
  email: 'CONTACT@MAMAIS01.COM',
  hotline: '+84 387 466 222',
  hotlineHref: 'tel:+84387466222',
  messenger: 'https://www.facebook.com/minh.khoa.908020/',
  contactPage: '/contact',
};

export const SHOP_POLICIES = {
  shipping: 'Phí vận chuyển KHÔNG tính trên website: phí tùy đơn vị vận chuyển và địa chỉ nhận, shop sẽ liên hệ báo phí cho khách sau khi đặt hàng. Tổng tiền khi đặt hàng chưa gồm phí vận chuyển.',
  payment: 'Thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng.',
  orderStatuses:
    'Trạng thái đơn: Chờ xác nhận (pending) → Đã xác nhận (confirmed) → Đang giao (shipping) → Hoàn thành (completed); hoặc Đã hủy (cancelled).',
  cancellation:
    'Đơn chỉ có thể hủy khi đang ở trạng thái Chờ xác nhận hoặc Đã xác nhận. Khách muốn hủy đơn hãy liên hệ shop qua hotline/Messenger kèm mã đơn.',
  orderTracking:
    'Khách đã đăng nhập xem đơn tại Tài khoản > Lịch sử đơn hàng (/account/orders). Khách chưa đăng nhập tra cứu bằng mã đơn (dạng DH2611150107; đơn cũ 8 ký tự, ví dụ #ABCD1234) + số điện thoại đặt hàng.',
  coupon: 'Mã giảm giá nhập ở bước thanh toán (/checkout). Mỗi mã có thể có giá trị đơn tối thiểu, hạn dùng và giới hạn lượt dùng.',

  deliveryTime: 'Chuẩn bị đơn 1–2 ngày làm việc sau khi xác nhận. Giao hàng: TP.HCM 1–3 ngày; tỉnh thành khác 3–5 ngày (không tính Chủ nhật, ngày lễ). Chỉ giao trong Việt Nam.',
  exchange: 'Đổi hàng trong 7 ngày kể từ khi nhận: sản phẩm còn tag, chưa giặt, chưa sử dụng. Đổi size hoặc mẫu khác giá bằng / cao hơn (bù chênh lệch), mỗi đơn đổi 1 lần. Shop chịu phí ship nếu lỗi do shop, khách chịu nếu đổi theo nhu cầu. Không áp dụng hàng giảm giá và phụ kiện. Liên hệ Messenger / hotline kèm mã đơn và ảnh.',
  returnPolicy: 'Chỉ nhận trả khi lỗi sản xuất hoặc giao sai mẫu / size, báo trong 3 ngày kể từ khi nhận kèm video mở hàng. Hoàn tiền bằng chuyển khoản trong 3–5 ngày làm việc sau khi shop nhận và kiểm tra hàng. Không nhận trả khi khách đổi ý.',
  warranty: 'Bảo hành lỗi đường may, bung chỉ, hỏng khóa kéo / nút trong 30 ngày kể từ khi nhận hàng.',
  care: 'Chất liệu xem trong mô tả sản phẩm. Giặt nước lạnh / dưới 30°C, lộn trái, không chất tẩy; phơi bóng râm, không sấy nhiệt cao; ủi mặt trái, tránh hình in.',
  invoice: 'Xuất hóa đơn điện tử theo yêu cầu: gửi thông tin qua email CONTACT@MAMAIS01.COM trong vòng 7 ngày kể từ khi đặt hàng.',
  openingHours: 'Giờ mở cửa: 10:00–21:00 hằng ngày.',
  storeAddress: 'Địa chỉ cửa hàng: 496/32/15 Dương Quảng Hàm, Phường An Nhơn, Quận Gò Vấp, TP.HCM.',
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
