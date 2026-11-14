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
    private final OrderService service = new OrderService(orders, mock(ProductRepository.class),
            mock(CouponService.class), mock(UserAccountService.class), mock(OrderNotifier.class),
            mock(com.mamais01.backend.inventory.service.InventoryService.class));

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

    @Test
    void nguoiKhacHuyDonKhachVangLai_bi403() {
        Order o = guestOrder();
        assertThatThrownBy(() -> service.cancelOrder(o.getId(), null, user("u-1", "user")))
                .isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(403));
    }
}
