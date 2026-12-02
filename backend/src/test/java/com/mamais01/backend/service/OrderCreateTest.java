package com.mamais01.backend.service;

import com.mamais01.backend.coupon.dto.AppliedCoupon;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.inventory.entity.InventoryMovementReason;
import com.mamais01.backend.inventory.entity.ProductVariantEntity;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Tạo / hủy đơn: kiểm tra hết trước khi ghi, server quyết định trạng thái, mã không dùng được thì từ chối (3.0),
 * tồn kho trừ / hoàn ở PostgreSQL qua InventoryService (4.3a) — không còn sửa tồn kho trong MongoDB.
 */
class OrderCreateTest {

    private static final String PID = "64b7f0c2a1b2c3d4e5f6b001";

    private final OrderStore orders = mock(OrderStore.class);
    private final ProductRepository products = mock(ProductRepository.class);
    private final CouponService coupons = mock(CouponService.class);
    private final InventoryService inventory = mock(InventoryService.class);
    private final OrderService service = new OrderService(orders, products, coupons, mock(UserAccountService.class),
            mock(OrderNotifier.class), inventory);
    private final AdminOrderService admin = new AdminOrderService(orders, coupons, mock(UserAccountService.class),
            mock(OrderNotifier.class), inventory);

    private Product product(int pgStock) {
        return product(pgStock, 200000.0);
    }

    private Product product(int pgStock, double price) {
        Product p = new Product();
        p.setId(PID);
        p.setName("Áo Thun");
        p.setPrice(price);
        p.setImages(new ArrayList<>(List.of("https://cdn/ao-thun.jpg")));
        when(products.findById(PID)).thenReturn(Optional.of(p));
        when(inventory.getVariant(PID, "M")).thenReturn(Optional.of(new ProductVariantEntity(PID, PID + "-M", "M", null, pgStock)));
        when(orders.create(any(Order.class), any(), anyString())).thenAnswer(inv -> inv.getArgument(0));
        return p;
    }

    private static OrderItem item(int qty, String size) {
        OrderItem i = new OrderItem();
        i.setProduct(PID);
        i.setName("Áo Thun");
        i.setSize(size);
        i.setQty(qty);
        i.setPrice(200000.0);
        return i;
    }

    private static Order request(List<OrderItem> items, String coupon) {
        Order o = new Order();
        o.setItems(new ArrayList<>(items));
        ShippingInfo s = new ShippingInfo();
        s.setFullName("Khách");
        s.setPhone("0901234567");
        s.setStreet("1 Lê Lợi");
        s.setProvince("HCM");
        o.setShippingInfo(s);
        o.setCouponCode(coupon);
        return o;
    }

    @Test
    void khachTuGuiTrangThai_idDonNguoiKhac_deuBiBoQua() {
        product(10);
        Order req = request(List.of(item(1, "M")), "");
        req.setId("64b7f0c2a1b2c3d4e5f6ffff");
        req.setPaymentStatus("paid");
        req.setOrderStatus("completed");
        req.setDeliveredAt(Instant.now());
        req.setDiscountAmount(999999.0);

        Order created = service.createOrder(req, null);
        assertThat(created.getId()).isNotEqualTo("64b7f0c2a1b2c3d4e5f6ffff").matches("[0-9a-f]{24}");
        assertThat(created.getPaymentStatus()).isEqualTo("pending");
        assertThat(created.getOrderStatus()).isEqualTo("pending");
        assertThat(created.getDeliveredAt()).isNull();
        assertThat(created.getDiscountAmount()).isZero();
        assertThat(created.getTotalPrice()).isEqualTo(200000.0); // không tính phí ship trên website
    }

    @Test
    void haiDongCungSize_gopLai_kiemTraTonKhoPostgres_khongTruKho() {
        product(5);
        assertThatThrownBy(() -> service.createOrder(request(List.of(item(3, "M"), item(3, "m")), ""), null))
                .isInstanceOf(ApiException.class).hasMessageContaining("không đủ hàng").hasMessageContaining("Còn: 5");
        verify(inventory, never()).reserveStock(anyString(), anyString(), anyInt(), anyString(), anyString());
        verify(orders, never()).create(any(), any(), any());
    }

    @Test
    void maKhongDungDuoc_tuChoiDon_chuaTruKho() {
        product(5);
        when(coupons.applyToOrder(eq("HETHAN"), anyDouble(), isNull(), anyString(), anyString()))
                .thenThrow(ApiException.badRequest("Mã giảm giá đã hết hạn"));
        assertThatThrownBy(() -> service.createOrder(request(List.of(item(1, "M")), "HETHAN"), null))
                .hasMessage("Mã giảm giá đã hết hạn");
        verify(inventory, never()).reserveStock(anyString(), anyString(), anyInt(), anyString(), anyString());
        verify(orders, never()).create(any(), any(), any());
    }

    @Test
    void maHopLe_truKhoPostgres1LanTongSoLuong_khongGhiTonKhoVaoMongo() {
        product(5);
        when(coupons.applyToOrder(eq("welcome20"), eq(400000.0), isNull(), eq("0901234567"), anyString()))
                .thenReturn(new AppliedCoupon("WELCOME20", 80000));
        Order created = service.createOrder(request(List.of(item(1, "M"), item(1, "m")), " welcome20 "), null);

        assertThat(created.getCouponCode()).isEqualTo("WELCOME20");
        assertThat(created.getDiscountAmount()).isEqualTo(80000.0);
        assertThat(created.getTotalPrice()).isEqualTo(400000.0 - 80000.0);
        verify(inventory).reserveStock(PID, "M", 2, created.getId(), "guest"); // gộp 2 dòng cùng size thành 1 lần trừ
        verify(products, never()).save(any());                                    // MongoDB không bị sửa trực tiếp
    }

    @Test
    void adminHuyDon_hoanKhoPostgres_hoanLuotMa() {
        Order o = new Order();
        o.setId("64b7f0c2a1b2c3d4e5f6c001");
        o.setUser("u1");
        o.setOrderStatus("pending");
        o.setItems(new ArrayList<>(List.of(item(2, "M"))));
        when(orders.findById(o.getId())).thenReturn(Optional.of(o));

        when(orders.findByIdForUpdate(o.getId())).thenReturn(Optional.of(o));
        when(orders.update(any(Order.class), anyString(), any())).thenAnswer(inv -> inv.getArgument(0));
        // Khách không tự hủy được (15/11) — chỉ admin hủy qua đổi trạng thái
        admin.updateOrderStatus(o.getId(), "cancelled", null, "admin-1");
        verify(inventory).releaseStock(eq(PID), eq("M"), eq(2), eq(o.getId()), eq("admin-1"),
                eq(InventoryMovementReason.ORDER_CANCELLED), anyString());
        verify(coupons).releaseForOrder(o.getId());
    }

    @Test
    void adminHuyKhiDangGiao_hoanKho_lyDoGiaoThatBai() {
        Order o = new Order();
        o.setId("64b7f0c2a1b2c3d4e5f6c002");
        o.setOrderStatus("shipping");
        o.setItems(new ArrayList<>(List.of(item(1, "M"))));
        when(orders.findById(o.getId())).thenReturn(Optional.of(o));

        when(orders.findByIdForUpdate(o.getId())).thenReturn(Optional.of(o));
        when(orders.update(any(Order.class), anyString(), any())).thenAnswer(inv -> inv.getArgument(0));

        admin.updateOrderStatus(o.getId(), "cancelled", null);
        verify(inventory).releaseStock(eq(PID), eq("M"), eq(1), eq(o.getId()), eq("admin"),
                eq(InventoryMovementReason.DELIVERY_FAILED), anyString());
        verify(coupons, never()).releaseForOrder(anyString()); // E3: đang giao thì không hoàn lượt mã
    }

    // ------------------------------------------------------------------ 5.4: giá & tiền

    private static void assertNothingWritten(InventoryService inventory, CouponService coupons, OrderStore orders) {
        verify(inventory, never()).reserveStock(anyString(), anyString(), anyInt(), anyString(), anyString());
        verify(coupons, never()).applyToOrder(anyString(), anyDouble(), any(), any(), any());
        verify(orders, never()).create(any(), any(), any());
    }

    @Test
    void E1_giaTrongGioKhacGiaHienTai_tuChoi_khongGhiGi() {
        product(5, 250000.0); // admin vừa tăng giá, giỏ vẫn 200.000đ
        assertThatThrownBy(() -> service.createOrder(request(List.of(item(1, "M")), "WELCOME"), null))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Giá sản phẩm Áo Thun đã thay đổi").hasMessageContaining("250.000đ");
        assertNothingWritten(inventory, coupons, orders);
    }

    @Test
    void E1_giaGiamCungTuChoi_khachSuaGiaCungBiChan() {
        product(5, 150000.0);
        assertThatThrownBy(() -> service.createOrder(request(List.of(item(1, "M")), ""), null)).hasMessageContaining("đã thay đổi");
        Product p = product(5, 200000.0);
        OrderItem cheat = item(1, "M");
        cheat.setPrice(1.0);
        assertThatThrownBy(() -> service.createOrder(request(List.of(cheat), ""), null)).hasMessageContaining("đã thay đổi");
        assertThat(p.getPrice()).isEqualTo(200000.0);
    }

    @Test
    void sanPhamNgungBan_tuChoi() {
        product(5).setActive(false);
        assertThatThrownBy(() -> service.createOrder(request(List.of(item(1, "M")), ""), null)).hasMessageContaining("ngừng bán");
        assertNothingWritten(inventory, coupons, orders);
    }

    @Test
    void tenVaAnhLayTuCSDL_khongTinTrinhDuyet() {
        product(5);
        OrderItem fake = item(1, "M");
        fake.setName("Tên giả");
        fake.setImage("https://evil/img.png");
        Order created = service.createOrder(request(List.of(fake), ""), null);
        assertThat(created.getItems().get(0).getName()).isEqualTo("Áo Thun");
        assertThat(created.getItems().get(0).getImage()).isEqualTo("https://cdn/ao-thun.jpg");
    }

    @Test
    void phiShipKhongTinhTrenWebsite_tongChiGomTienHangSauGiam() {
        // Chủ shop chốt 15/11: phí ship do đơn vị vận chuyển báo riêng → đơn lưu 0, tổng = tiền hàng − giảm giá
        product(10);
        when(coupons.applyToOrder(eq("GIAM150"), eq(600000.0), isNull(), anyString(), anyString()))
                .thenReturn(new AppliedCoupon("GIAM150", 150000));
        Order a = service.createOrder(request(List.of(item(3, "M")), "GIAM150"), null);
        assertThat(a.getShippingPrice()).isZero();
        assertThat(a.getTotalPrice()).isEqualTo(600000.0 - 150000.0);

        // Tổng cao hay thấp đều không có phí ship
        when(coupons.applyToOrder(eq("GIAM100"), eq(600000.0), isNull(), anyString(), anyString()))
                .thenReturn(new AppliedCoupon("GIAM100", 100000));
        Order b = service.createOrder(request(List.of(item(3, "M")), "GIAM100"), null);
        assertThat(b.getShippingPrice()).isZero();
        assertThat(b.getTotalPrice()).isEqualTo(500000.0);

        // Không mã
        assertThat(service.createOrder(request(List.of(item(2, "M"), item(1, "M")), ""), null).getShippingPrice()).isZero();
    }

    @Test
    void tienTinhBangBigDecimal_khongSaiSoDouble() {
        product(99, 33333.33);
        OrderItem it = item(3, "M");
        it.setPrice(33333.33);
        Order o = service.createOrder(request(List.of(it), ""), null);
        assertThat(o.getItemsPrice()).isEqualTo(99999.99); // double cộng dồn cho 99999.98999999999
        assertThat(o.getTotalPrice()).isEqualTo(99999.99); // không cộng phí ship
    }

    private Order existing(String method, String status) {
        Order o = new Order();
        o.setId("64b7f0c2a1b2c3d4e5f6c0" + method.length() + status.length());
        o.setOrderStatus(status);
        o.setPaymentMethod(method);
        o.setPaymentStatus("pending");
        o.setItems(new ArrayList<>(List.of(item(1, "M"))));
        when(orders.findById(o.getId())).thenReturn(Optional.of(o));

        when(orders.findByIdForUpdate(o.getId())).thenReturn(Optional.of(o));
        when(orders.update(any(Order.class), anyString(), any())).thenAnswer(inv -> inv.getArgument(0));
        return o;
    }

    @Test
    void C3_codGiaoThanhCong_tuDongDaThu_chuyenKhoanThiKhong_adminChiDinhThiTheoAdmin() {
        assertThat(admin.updateOrderStatus(existing("cod", "shipping").getId(), "completed", null).getPaymentStatus()).isEqualTo("paid");
        // chuyển khoản: tiền xác nhận riêng, không tự đánh dấu; chưa nhận tiền thì không hoàn tất được
        assertThatThrownBy(() -> admin.updateOrderStatus(existing("bank_transfer", "shipping").getId(), "completed", null))
                .isInstanceOf(com.mamais01.backend.exception.ApiException.class).hasMessageContaining("chưa nhận được tiền");
        assertThat(admin.updateOrderStatus(existing("bank_transfer", "shipping").getId(), "completed", "paid").getPaymentStatus())
                .isEqualTo("paid");
        assertThat(admin.updateOrderStatus(existing("cod", "shipping").getId(), "completed", "failed").getPaymentStatus()).isEqualTo("failed");
        assertThat(admin.updateOrderStatus(existing("cod", "confirmed").getId(), "shipping", null).getPaymentStatus()).isEqualTo("pending");
    }
}
