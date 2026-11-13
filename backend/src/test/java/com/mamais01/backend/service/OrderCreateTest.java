package com.mamais01.backend.service;

import com.mamais01.backend.coupon.dto.AppliedCoupon;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.repository.OrderRepository;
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
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Tạo đơn: kiểm tra hết trước khi ghi, server quyết định trạng thái, mã không dùng được thì từ chối (3.0). */
class OrderCreateTest {

    private final OrderRepository orders = mock(OrderRepository.class);
    private final ProductRepository products = mock(ProductRepository.class);
    private final CouponService coupons = mock(CouponService.class);
    private final OrderService service = new OrderService(orders, products, coupons, mock(UserAccountService.class),
            mock(EmailService.class));

    private Product product(int stock) {
        Product p = new Product();
        p.setId("64b7f0c2a1b2c3d4e5f6b001");
        p.setName("Áo Thun");
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(stock);
        p.setVariants(new ArrayList<>(List.of(v)));
        when(products.findById(p.getId())).thenReturn(Optional.of(p));
        when(orders.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        return p;
    }

    private static OrderItem item(int qty) {
        OrderItem i = new OrderItem();
        i.setProduct("64b7f0c2a1b2c3d4e5f6b001");
        i.setName("Áo Thun");
        i.setSize("M");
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
        o.setShippingInfo(s);
        o.setCouponCode(coupon);
        return o;
    }

    @Test
    void khachTuGuiTrangThai_idDonNguoiKhac_deuBiBoQua() {
        product(10);
        Order req = request(List.of(item(1)), "");
        req.setId("64b7f0c2a1b2c3d4e5f6ffff");          // id đơn của người khác
        req.setPaymentStatus("paid");                    // tự nhận đã thanh toán
        req.setOrderStatus("completed");
        req.setDeliveredAt(Instant.now());
        req.setDiscountAmount(999999.0);

        Order created = service.createOrder(req, null);
        assertThat(created.getId()).isNotEqualTo("64b7f0c2a1b2c3d4e5f6ffff").matches("[0-9a-f]{24}");
        assertThat(created.getPaymentStatus()).isEqualTo("pending");
        assertThat(created.getOrderStatus()).isEqualTo("pending");
        assertThat(created.getDeliveredAt()).isNull();
        assertThat(created.getDiscountAmount()).isZero();
        assertThat(created.getTotalPrice()).isEqualTo(200000.0 + 30000.0);
    }

    @Test
    void haiDongCungSize_gopLaiKiemTraTonKho_khongTruAm() {
        Product p = product(5);
        assertThatThrownBy(() -> service.createOrder(request(List.of(item(3), item(3)), ""), null))
                .isInstanceOf(ApiException.class).hasMessageContaining("không đủ hàng");
        assertThat(p.getVariants().get(0).getStock()).isEqualTo(5);
        verify(products, never()).save(any());
        verify(orders, never()).save(any());
    }

    @Test
    void maKhongDungDuoc_tuChoiDon_chuaTruKho() {
        Product p = product(5);
        when(coupons.applyToOrder(eq("HETHAN"), anyDouble(), isNull(), anyString(), anyString()))
                .thenThrow(ApiException.badRequest("Mã giảm giá đã hết hạn"));
        assertThatThrownBy(() -> service.createOrder(request(List.of(item(1)), "HETHAN"), null))
                .hasMessage("Mã giảm giá đã hết hạn");
        assertThat(p.getVariants().get(0).getStock()).as("chưa trừ kho").isEqualTo(5);
        verify(products, never()).save(any());
        verify(orders, never()).save(any());
    }

    @Test
    void maHopLe_apDungGiamGia_maChuanInHoa_truKhoSauCung() {
        Product p = product(5);
        when(coupons.applyToOrder(eq("welcome20"), eq(400000.0), isNull(), eq("0901234567"), anyString()))
                .thenReturn(new AppliedCoupon("WELCOME20", 80000));
        Order created = service.createOrder(request(List.of(item(2)), " welcome20 "), null);

        assertThat(created.getCouponCode()).isEqualTo("WELCOME20");
        assertThat(created.getDiscountAmount()).isEqualTo(80000.0);
        assertThat(created.getTotalPrice()).isEqualTo(400000.0 + 30000.0 - 80000.0);
        assertThat(p.getVariants().get(0).getStock()).isEqualTo(3);
        assertThat(p.getSold()).isEqualTo(2);
    }
}
