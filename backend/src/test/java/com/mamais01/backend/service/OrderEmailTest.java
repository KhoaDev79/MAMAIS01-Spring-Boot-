package com.mamais01.backend.service;

import com.mamais01.backend.common.outbox.OutboxService;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailSendException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Email đơn hàng (lỗi #5, #6; task 5.7): tới đúng người, mã đơn 8 ký tự như trang tra cứu, đi qua outbox
 * (nghiệp vụ chỉ ghi sự kiện, job nền gửi theo dữ liệu mới nhất, lỗi gửi → ném ra để thử lại).
 */
class OrderEmailTest {

    private static final String ORDER_ID = "64b7f0c2a1b2c3d4e5f6a0b1";

    private final OrderStore orders = mock(OrderStore.class);
    private final UserAccountService users = mock(UserAccountService.class);
    private final EmailService email = mock(EmailService.class);
    private final OutboxService outbox = mock(OutboxService.class);
    private final OrderNotifier notifier = new OrderNotifier(outbox, orders, users, email);

    private Order order(String userId, String shippingEmail, String status) {
        Order o = new Order();
        o.setId(ORDER_ID);
        o.setUser(userId);
        o.setGuest(userId == null);
        o.setOrderStatus(status);
        o.setTotalPrice(230000.0);
        o.setShippingPrice(30000.0);
        OrderItem i = new OrderItem();
        i.setName("Áo Thun");
        i.setSize("M");
        i.setQty(1);
        i.setPrice(200000.0);
        o.setItems(new ArrayList<>(List.of(i)));
        ShippingInfo s = new ShippingInfo();
        s.setEmail(shippingEmail);
        o.setShippingInfo(s);
        when(orders.findById(ORDER_ID)).thenReturn(Optional.of(o));

        when(orders.findByIdForUpdate(ORDER_ID)).thenReturn(Optional.of(o));
        return o;
    }

    @Test
    void maDon_8KyTuGiongTrangTraCuu() {
        assertThat(OrderNotifier.shortId(ORDER_ID)).isEqualTo("E5F6A0B1");
        assertThat(OrderService.getShortId(ORDER_ID)).isEqualTo("E5F6A0B1");
    }

    @Test
    void nguoiNhan_uuTienEmailGiaoHang_sauDoEmailTaiKhoan() {
        assertThat(OrderNotifier.resolveRecipient(order("u1", " khach@mail.com ", "pending"), "tk@mail.com")).contains("khach@mail.com");
        assertThat(OrderNotifier.resolveRecipient(order("u1", "", "pending"), "tk@mail.com")).contains("tk@mail.com");
        assertThat(OrderNotifier.resolveRecipient(order("u1", "khong-hop-le", "pending"), "tk@mail.com")).contains("tk@mail.com");
        assertThat(OrderNotifier.resolveRecipient(order(null, null, "pending"), null)).isEmpty();
    }

    @Test
    void nghiepVuChiGhiSuKienOutbox_khongGuiNgay() {
        notifier.orderPlaced(ORDER_ID);
        notifier.statusChanged(ORDER_ID);
        verify(outbox).enqueue("order", ORDER_ID, OrderNotifier.CONFIRMATION, Map.of());
        verify(outbox).enqueue("order", ORDER_ID, OrderNotifier.STATUS_UPDATE, Map.of());
        verify(email, never()).sendEmail(anyString(), anyString(), anyString());
    }

    @Test
    void xacNhanDon_guiEmailGiaoHang_noiDungDayDu() throws Exception {
        order("u1", "khach@mail.com", "pending");
        notifier.sendConfirmation(ORDER_ID);
        verify(email).send(eq("khach@mail.com"), eq("[MAMAIS01] Xác nhận đơn hàng #E5F6A0B1"), contains("Áo Thun"));
    }

    @Test
    void doiTrangThai_guiToiEmailTaiKhoan_theoTrangThaiHienTai() throws Exception {
        order("u1", null, "shipping");
        when(users.findEmailById("u1")).thenReturn(Optional.of("tk@mail.com"));
        notifier.sendStatusUpdate(ORDER_ID);
        verify(email).send(eq("tk@mail.com"), eq("[MAMAIS01] Đơn hàng đang được giao #E5F6A0B1"), contains("đơn vị vận chuyển"));
    }

    @Test
    void donDaSangTrangThaiKhac_khongGuiEmailCu_khachVangLaiKhongEmail_khongGui() throws Exception {
        order("u1", "khach@mail.com", "pending"); // chờ xác nhận: không có email cập nhật
        notifier.sendStatusUpdate(ORDER_ID);
        order(null, null, "confirmed");
        notifier.sendStatusUpdate(ORDER_ID);
        notifier.sendConfirmation(ORDER_ID);
        when(orders.findById("khong-con")).thenReturn(Optional.empty());

        when(orders.findByIdForUpdate("khong-con")).thenReturn(Optional.empty());
        notifier.sendConfirmation("khong-con");
        verify(email, never()).send(anyString(), anyString(), anyString());
    }

    @Test
    void loiMayChuMail_nemRaDeOutboxThuLai() throws Exception {
        order("u1", "khach@mail.com", "pending");
        doThrow(new MailSendException("SMTP lỗi")).when(email).send(anyString(), anyString(), anyString());
        assertThatThrownBy(() -> notifier.sendConfirmation(ORDER_ID)).isInstanceOf(MailSendException.class);
    }

    @Test
    void dichVuDonHang_doiTrangThai_chiGhiSuKien() {
        OrderNotifier n = mock(OrderNotifier.class);
        OrderService service = new OrderService(orders, mock(ProductRepository.class), mock(CouponService.class), users, n,
                mock(InventoryService.class));
        Order o = order("u1", null, "pending");
        when(orders.update(any(Order.class), anyString(), anyString())).thenAnswer(inv -> inv.getArgument(0));
        service.updateOrderStatus(ORDER_ID, "confirmed", null);
        verify(n).statusChanged(ORDER_ID);
        o.setOrderStatus("shipping");
        service.updateOrderStatus(ORDER_ID, "completed", null);
        verify(n, org.mockito.Mockito.times(2)).statusChanged(ORDER_ID); // giao thành công: cũng báo khách
    }

    @org.junit.jupiter.api.Test
    void emailXacNhan_coNutTraCuuDon_khiCoSiteUrl() {
        com.mamais01.backend.model.Order o = new com.mamais01.backend.model.Order();
        o.setId("6a1b2c3d4e5f60718293a4b5");
        o.setOrderNumber("DH2611210001");
        o.setItems(java.util.List.of());
        o.setTotalPrice(100000.0);
        String html = OrderNotifier.confirmationHtml(o, "https://shop.example");
        org.assertj.core.api.Assertions.assertThat(html)
                .contains("href=\"https://shop.example/track-order?code=DH2611210001\"")
                .contains("TRA CỨU ĐƠN HÀNG")
                .contains("href=\"https://shop.example/help\""); // chân email chung
        org.assertj.core.api.Assertions.assertThat(OrderNotifier.confirmationHtml(o)).doesNotContain("track-order");
    }

    @org.junit.jupiter.api.Test
    void emailTrangThai_huyDon_coLyDo_vaHoanTien_khongCoCacBuoc() {
        com.mamais01.backend.model.Order o = new com.mamais01.backend.model.Order();
        o.setId("6a1b2c3d4e5f60718293a4b5");
        o.setOrderNumber("DH2611210002");
        o.setItems(java.util.List.of());
        o.setTotalPrice(100000.0);
        o.setOrderStatus("cancelled");
        o.setPaymentStatus("refunded");
        o.setCancelledReason("<b>Hết hàng</b>");
        String html = OrderNotifier.statusHtml(o, "", "[MAMAIS01] Đơn hàng đã bị hủy DH2611210002");
        org.assertj.core.api.Assertions.assertThat(html)
                .contains("Đơn hàng đã bị hủy").contains("&lt;b&gt;Hết hàng&lt;/b&gt;").contains("đã hoàn tiền")
                .doesNotContain("<b>Hết hàng</b>").doesNotContain("Đang giao</td>");
    }

    @org.junit.jupiter.api.Test
    void emailDangGiao_coMaVanDon_donHuyThiKhong() {
        com.mamais01.backend.model.Order o = new com.mamais01.backend.model.Order();
        o.setId("6a1b2c3d4e5f60718293a4b6");
        o.setOrderNumber("DH2611210003");
        o.setItems(java.util.List.of());
        o.setTotalPrice(100000.0);
        o.setOrderStatus("shipping");
        o.setCarrier("spx");
        o.setTrackingNumber("SPXVN012345678901");
        String html = OrderNotifier.statusHtml(o, "", "[MAMAIS01] Đơn hàng đang được giao DH2611210003");
        org.assertj.core.api.Assertions.assertThat(html).contains("MÃ VẬN ĐƠN").contains("SPXVN012345678901").contains("SPX Express");

        // Đơn cũ chưa có vận đơn → không có khối mã
        o.setTrackingNumber(null);
        org.assertj.core.api.Assertions.assertThat(OrderNotifier.statusHtml(o, "", "s")).doesNotContain("MÃ VẬN ĐƠN");
        // Hủy khi đang giao → không nhắc mã vận đơn
        o.setTrackingNumber("SPXVN012345678901");
        o.setOrderStatus("cancelled");
        org.assertj.core.api.Assertions.assertThat(OrderNotifier.statusHtml(o, "", "s")).doesNotContain("SPXVN012345678901");
    }

    @org.junit.jupiter.api.Test
    void emailMa_maLaMotChuoiLien_chonNhanhDuoc() {
        String html = new com.mamais01.backend.user.service.PasswordResetMailerProbe().code("123456");
        org.assertj.core.api.Assertions.assertThat(html).contains(">123456<").contains("user-select:all").contains("10 phút");
    }
}
