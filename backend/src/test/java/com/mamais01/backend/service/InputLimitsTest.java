package com.mamais01.backend.service;

import com.mamais01.backend.common.web.Pagination;
import com.mamais01.backend.dto.auth.RegisterRequest;
import com.mamais01.backend.dto.auth.UpdateProfileRequest;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Address;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.Review;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.repository.ProductRepository;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

/** A10: giới hạn đầu vào (phân trang, đơn hàng, đánh giá, độ dài chuỗi). */
class InputLimitsTest {

    private static final Validator VALIDATOR = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void phanTrang_giaTriXau_duocChuanHoa() {
        assertThat(Pagination.limit(100000)).isEqualTo(100);
        assertThat(Pagination.limit(0)).isEqualTo(1);
        assertThat(Pagination.limit(-5)).isEqualTo(1);
        assertThat(Pagination.limit(20)).isEqualTo(20);
        assertThat(Pagination.page(0)).isEqualTo(1);
        assertThat(Pagination.page(-3)).isEqualTo(1);
        assertThat(Pagination.page(4)).isEqualTo(4);
    }

    private static OrderItem item(Integer qty) {
        OrderItem i = new OrderItem();
        i.setProduct("64b7f0c2a1b2c3d4e5f6a001");
        i.setSize("M");
        i.setQty(qty);
        i.setPrice(100000.0);
        return i;
    }

    private static Order order(List<OrderItem> items) {
        Order o = new Order();
        o.setItems(items);
        ShippingInfo s = new ShippingInfo();
        s.setFullName("Khách");
        s.setPhone("0901234567");
        s.setStreet("1 Lê Lợi");
        s.setProvince("HCM");
        o.setShippingInfo(s);
        return o;
    }

    private static void assert400(Runnable r, String message) {
        assertThatThrownBy(r::run).isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(400))
                .hasMessageContaining(message);
    }

    @Test
    void datHang_soLuongAm_0_100_hoacThieu_bi400() {
        for (Integer qty : new Integer[]{-5, 0, 100, null}) {
            assert400(() -> OrderInputRules.validateOrderInput(order(List.of(item(qty)))), "Số lượng");
        }
        assertThatCode(() -> OrderInputRules.validateOrderInput(order(List.of(item(1), item(99))))).doesNotThrowAnyException();
    }

    @Test
    void datHang_qua50SanPham_hoacThieuMaSanPham_bi400() {
        List<OrderItem> many = new ArrayList<>();
        for (int i = 0; i < 51; i++) many.add(item(1));
        assert400(() -> OrderInputRules.validateOrderInput(order(many)), "tối đa 50");

        OrderItem noProduct = item(1);
        noProduct.setProduct(null);
        assert400(() -> OrderInputRules.validateOrderInput(order(List.of(noProduct))), "không hợp lệ");

        OrderItem noPrice = item(1);
        noPrice.setPrice(null);
        assert400(() -> OrderInputRules.validateOrderInput(order(List.of(noPrice))), "Giá sản phẩm");
    }

    @Test
    void datHang_thongTinGiaoHangQuaDai_bi400() {
        Order o = order(List.of(item(1)));
        o.getShippingInfo().setNote("x".repeat(501));
        assert400(() -> OrderInputRules.validateOrderInput(o), "Ghi chú quá dài");
        o.getShippingInfo().setNote("x".repeat(500));
        o.getShippingInfo().setPhone("0".repeat(21));
        assert400(() -> OrderInputRules.validateOrderInput(o), "Số điện thoại quá dài");
    }

    @Test
    void danhGia_diemNgoai1Den5_hoacBinhLuanQuaDai_bi400() {
        ProductService products = new ProductService(mock(ProductRepository.class), mock(ApplicationEventPublisher.class));
        for (Integer rating : new Integer[]{null, 0, 6, 1000}) {
            Review r = new Review();
            r.setRating(rating);
            assert400(() -> products.addReview("p1", r), "Điểm đánh giá");
        }
        Review longComment = new Review();
        longComment.setRating(5);
        longComment.setComment("x".repeat(1001));
        assert400(() -> products.addReview("p1", longComment), "quá dài");
    }

    private static Set<String> violations(Object o) {
        return VALIDATOR.validate(o).stream().map(ConstraintViolation::getMessage).collect(Collectors.toSet());
    }

    @Test
    void dto_doDaiChuoi_baoLoiTiengViet() {
        RegisterRequest r = new RegisterRequest();
        r.setName("x".repeat(101));
        r.setEmail("a@mail.com");
        r.setPassword("x".repeat(73));
        assertThat(violations(r)).contains("Họ tên quá dài (tối đa 100 ký tự)", "Mật khẩu quá dài (tối đa 72 ký tự không dấu)");

        UpdateProfileRequest p = new UpdateProfileRequest();
        Address a = new Address();
        a.setStreet("x".repeat(256));
        p.setAddresses(List.of(a));
        assertThat(violations(p)).contains("Địa chỉ quá dài (tối đa 255 ký tự)");

        UpdateProfileRequest ok = new UpdateProfileRequest();
        ok.setName("Khách");
        ok.setPhone("0901234567");
        assertThat(violations(ok)).isEmpty();
    }
}
