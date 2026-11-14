package com.mamais01.backend.service;

import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Lỗi #5 + #6: email đơn hàng phải tới đúng khách và dùng mã đơn 8 ký tự như trang tra cứu. */
class OrderEmailTest {

    private static final String ORDER_ID = "64b7f0c2a1b2c3d4e5f6a0b1";

    private final OrderStore orders = mock(OrderStore.class);
    private final UserAccountService users = mock(UserAccountService.class);
    private final EmailService email = mock(EmailService.class);
    private final OrderService service = new OrderService(orders, mock(ProductRepository.class),
            mock(CouponService.class), users, email,
            mock(com.mamais01.backend.inventory.service.InventoryService.class));

    private static Order order(String userId, String shippingEmail) {
        Order o = new Order();
        o.setId(ORDER_ID);
        o.setUser(userId);
        o.setGuest(userId == null);
        o.setOrderStatus("pending");
        ShippingInfo s = new ShippingInfo();
        s.setEmail(shippingEmail);
        o.setShippingInfo(s);
        return o;
    }

    @Test
    void maDon_8KyTuGiongTrangTraCuu() {
        assertThat(OrderService.getShortId(ORDER_ID)).isEqualTo("E5F6A0B1");
    }

    @Test
    void nguoiNhan_uuTienEmailGiaoHang_sauDoEmailTaiKhoan() {
        assertThat(OrderService.resolveRecipient(order("u1", " khach@mail.com "), "tk@mail.com")).contains("khach@mail.com");
        assertThat(OrderService.resolveRecipient(order("u1", ""), "tk@mail.com")).contains("tk@mail.com");
        assertThat(OrderService.resolveRecipient(order("u1", "khong-hop-le"), "tk@mail.com")).contains("tk@mail.com");
        assertThat(OrderService.resolveRecipient(order(null, null), null)).isEmpty();
    }

    @Test
    void doiTrangThai_guiToiEmailTaiKhoan_maDon8KyTu() {
        Order o = order("u1", null);
        when(orders.findById(ORDER_ID)).thenReturn(Optional.of(o));
        when(orders.update(any(Order.class), anyString(), anyString())).thenAnswer(inv -> inv.getArgument(0));
        when(users.findEmailById("u1")).thenReturn(Optional.of("tk@mail.com"));

        service.updateOrderStatus(ORDER_ID, "confirmed", null);

        verify(email).sendEmail(eq("tk@mail.com"), eq("[MAMAIS01] Cập nhật đơn hàng #E5F6A0B1"), contains("#E5F6A0B1"));
    }

    @Test
    void khachVangLaiKhongCoEmail_khongGui() {
        Order o = order(null, null);
        o.setOrderStatus("confirmed"); // A4: chỉ chuyển sang "đang giao" từ "đã xác nhận"
        when(orders.findById(ORDER_ID)).thenReturn(Optional.of(o));
        when(orders.update(any(Order.class), anyString(), anyString())).thenAnswer(inv -> inv.getArgument(0));

        service.updateOrderStatus(ORDER_ID, "shipping", null);

        verify(email, never()).sendEmail(anyString(), anyString(), anyString());
    }
}
