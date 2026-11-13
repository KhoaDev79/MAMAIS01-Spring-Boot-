package com.mamais01.backend.service;

import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.model.User;
import com.mamais01.backend.repository.CouponRepository;
import com.mamais01.backend.repository.OrderRepository;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.repository.UserRepository;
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

    private final OrderRepository orders = mock(OrderRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final EmailService email = mock(EmailService.class);
    private final OrderService service = new OrderService(orders, mock(ProductRepository.class),
            mock(CouponRepository.class), users, email);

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
        when(orders.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));
        User u = new User();
        u.setId("u1");
        u.setEmail("tk@mail.com");
        when(users.findById("u1")).thenReturn(Optional.of(u));

        service.updateOrderStatus(ORDER_ID, "confirmed", null);

        verify(email).sendEmail(eq("tk@mail.com"), eq("[MAMAIS01] Cập nhật đơn hàng #E5F6A0B1"), contains("#E5F6A0B1"));
    }

    @Test
    void khachVangLaiKhongCoEmail_khongGui() {
        Order o = order(null, null);
        when(orders.findById(ORDER_ID)).thenReturn(Optional.of(o));
        when(orders.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        service.updateOrderStatus(ORDER_ID, "shipping", null);

        verify(email, never()).sendEmail(anyString(), anyString(), anyString());
    }
}
