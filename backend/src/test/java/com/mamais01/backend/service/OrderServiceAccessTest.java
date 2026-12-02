package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.User;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Lỗi #4: đơn của khách vãng lai (không gắn tài khoản) không được làm sập API xem / hủy đơn (500). */
class OrderServiceAccessTest {

    private final OrderStore orders = mock(OrderStore.class);
    private final UserAccountService accounts = mock(UserAccountService.class);
    private final OrderService service = new OrderService(orders, mock(ProductRepository.class),
            mock(CouponService.class), accounts, mock(OrderNotifier.class),
            mock(com.mamais01.backend.inventory.service.InventoryService.class));
    private final AdminOrderService admin = new AdminOrderService(orders, mock(CouponService.class), accounts,
            mock(OrderNotifier.class), mock(com.mamais01.backend.inventory.service.InventoryService.class));

    private static User user(String id, String role) {
        User u = new User();
        u.setId(id);
        u.setRole(role);
        return u;
    }

    private Order guestOrder() {
        Order o = new Order();
        o.setId("64b7f0c2a1b2c3d4e5f6a001");
        o.setGuest(true);
        o.setOrderStatus("pending");
        when(orders.findById(o.getId())).thenReturn(Optional.of(o));

        when(orders.findByIdForUpdate(o.getId())).thenReturn(Optional.of(o));
        return o;
    }

    @Test
    void adminXemDonKhachVangLai_duoc() {
        Order o = guestOrder();
        assertThat(service.getOrderById(o.getId(), user("admin-1", "admin"))).isSameAs(o);
    }

    @Test
    void nguoiKhacXemDonKhachVangLai_bi403() {
        Order o = guestOrder();
        assertThatThrownBy(() -> service.getOrderById(o.getId(), user("u-1", "user")))
                .isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(403));
    }

    /** Danh sách đơn admin: thông tin khách của cả trang nạp 1 lần (tránh N+1); trang toàn đơn vãng lai không được 500. */
    @Test
    void danhSachDonAdmin_napKhachTheoLo_vaChiuDuocDonVangLai() {
        Order guest = new Order();
        guest.setId("g1");
        Order a = new Order();
        a.setId("o1");
        a.setUser("u-1");
        Order b = new Order();
        b.setId("o2");
        b.setUser("u-1");
        User u = user("u-1", "user");
        u.setName("An");
        u.setEmail("an@example.com");

        when(orders.search(null, null, null, "createdAt", "desc", 1, 20))
                .thenReturn(new org.springframework.data.domain.PageImpl<>(java.util.List.of(guest, a, b)));
        when(accounts.findBasicByIds(org.mockito.ArgumentMatchers.anyCollection()))
                .thenReturn(java.util.Map.of("u-1", u));

        admin.getAllOrders(null, null, null, "createdAt", "desc", 1, 20);

        org.mockito.Mockito.verify(accounts, org.mockito.Mockito.times(1)).findBasicByIds(org.mockito.ArgumentMatchers.anyCollection());
        org.mockito.Mockito.verify(accounts, org.mockito.Mockito.never()).findById(org.mockito.ArgumentMatchers.any());
        assertThat(guest.getUserObj()).isNull();
        assertThat(a.getUserObj().getEmail()).isEqualTo("an@example.com");
        assertThat(b.getUserObj().getName()).isEqualTo("An");
    }

    @Test
    void danhSachDonAdmin_toanDonVangLai_khongLoi() {
        Order guest = new Order();
        guest.setId("g1");
        when(orders.search(null, null, null, "createdAt", "desc", 1, 20))
                .thenReturn(new org.springframework.data.domain.PageImpl<>(java.util.List.of(guest)));
        when(accounts.findBasicByIds(org.mockito.ArgumentMatchers.anyCollection())).thenReturn(java.util.Map.of());

        assertThat(admin.getAllOrders(null, null, null, "createdAt", "desc", 1, 20).getContent()).containsExactly(guest);
        assertThat(guest.getUserObj()).isNull();
    }
}
