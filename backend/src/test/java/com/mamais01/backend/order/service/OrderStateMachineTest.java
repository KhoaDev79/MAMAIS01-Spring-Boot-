package com.mamais01.backend.order.service;

import com.mamais01.backend.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** A4: đơn chỉ đi tiến từng bước, hủy trước khi hoàn tất, không quay ngược; thanh toán đi đúng chiều. */
class OrderStateMachineTest {

    @ParameterizedTest(name = "{0} → {1} hợp lệ")
    @CsvSource({"pending,confirmed", "confirmed,shipping", "shipping,completed",
            "pending,cancelled", "confirmed,cancelled", "shipping,cancelled"})
    void diTienTungBuoc_vaHuyTruocKhiHoanTat(String from, String to) {
        assertThat(OrderStateMachine.checkOrder(from, to)).isTrue();
    }

    @ParameterizedTest(name = "{0} → {1} bị chặn: {2}")
    @CsvSource(delimiter = '|', value = {
            "pending|shipping|lần lượt từng bước (tiếp theo: Đã xác nhận)",
            "pending|completed|lần lượt từng bước",
            "confirmed|completed|lần lượt từng bước (tiếp theo: Đang giao)",
            "shipping|confirmed|không được quay lại",
            "confirmed|pending|không được quay lại",
            "completed|cancelled|đơn đã hoàn tất, không đổi được nữa",
            "completed|shipping|đơn đã hoàn tất",
            "cancelled|pending|đơn đã bị hủy, không đổi được nữa"})
    void saiQuyTac_400_kemLyDoTiengViet(String from, String to, String reason) {
        assertThatThrownBy(() -> OrderStateMachine.checkOrder(from, to))
                .isInstanceOf(ApiException.class)
                .hasMessageStartingWith("Không thể chuyển đơn từ")
                .hasMessageContaining(reason);
    }

    @Test
    void cungTrangThai_khongDoi_trangThaiLa_400() {
        assertThat(OrderStateMachine.checkOrder("shipping", "shipping")).isFalse();
        assertThat(OrderStateMachine.checkOrder("cancelled", "cancelled")).isFalse();
        assertThatThrownBy(() -> OrderStateMachine.checkOrder("pending", "lost")).hasMessageContaining("không hợp lệ");
        assertThatThrownBy(() -> OrderStateMachine.checkOrder("pending", null)).hasMessageContaining("không hợp lệ");
    }

    @Test
    void thanhToan_dungChieu() {
        assertThat(OrderStateMachine.checkPayment("pending", "paid")).isTrue();
        assertThat(OrderStateMachine.checkPayment("pending", "failed")).isTrue();
        assertThat(OrderStateMachine.checkPayment("failed", "pending")).as("thử thanh toán lại").isTrue();
        assertThat(OrderStateMachine.checkPayment("paid", "refunded")).isTrue();
        assertThat(OrderStateMachine.checkPayment("paid", "paid")).isFalse();
        assertThatThrownBy(() -> OrderStateMachine.checkPayment("paid", "pending")).hasMessageContaining("Đã thanh toán");
        assertThatThrownBy(() -> OrderStateMachine.checkPayment("pending", "refunded")).as("chưa thu thì không hoàn tiền");
        assertThatThrownBy(() -> OrderStateMachine.checkPayment("refunded", "paid")).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> OrderStateMachine.checkPayment("pending", "cancelled")).hasMessageContaining("không hợp lệ");
    }

    @Test
    void suaDiaChi_vaKhachHuy_chiKhiChuaGiao() {
        assertThat(OrderStateMachine.canEditShipping("pending")).isTrue();
        assertThat(OrderStateMachine.canEditShipping("confirmed")).isTrue();
        assertThat(OrderStateMachine.canEditShipping("shipping")).isFalse();
        assertThat(OrderStateMachine.canEditShipping("completed")).isFalse();
        assertThat(OrderStateMachine.customerCanCancel("confirmed")).isTrue();
        assertThat(OrderStateMachine.customerCanCancel("shipping")).isFalse();
    }
}
