package com.mamais01.backend.migration;

import com.mamais01.backend.order.dto.OrderImportRecord;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Đọc đơn MongoDB: dữ liệu thật trộn kiểu (user ObjectId / chuỗi, tiền Double / Integer). */
class OrderDocumentMapperTest {

    private static final ObjectId PRODUCT = new ObjectId("64b7f0c2a1b2c3d4e5f6b001");

    private static Document base() {
        return new Document("_id", new ObjectId("64b7f0c2a1b2c3d4e5f6c001"))
                .append("user", new ObjectId("64b7f0c2a1b2c3d4e5f60001")).append("isGuest", false)
                .append("items", List.of(new Document("product", PRODUCT).append("name", "Áo").append("price", 199000.5)
                        .append("size", "m").append("qty", 2).append("image", "https://img")))
                .append("shippingInfo", new Document("fullName", " Nguyễn A ").append("phone", "0901234567").append("email", "")
                        .append("street", "1 Lê Lợi").append("province", "HCM"))
                .append("paymentMethod", "cod").append("paymentStatus", "pending").append("orderStatus", "pending")
                .append("couponCode", "welcome20").append("discountAmount", 0).append("itemsPrice", 398001.0)
                .append("shippingPrice", 30000).append("totalPrice", 428001)
                .append("createdAt", Date.from(Instant.parse("2026-07-01T03:00:00.123Z")))
                .append("updatedAt", Date.from(Instant.parse("2026-07-02T03:00:00Z")));
    }

    @Test
    void donThat_chuanHoaKieuDuLieu_chupDanhMuc() {
        OrderImportRecord r = OrderDocumentMapper.map(base(), Map.of(PRODUCT.toHexString(), "TEES"));
        assertThat(r.userId()).isEqualTo("64b7f0c2a1b2c3d4e5f60001");
        assertThat(r.guest()).isFalse();
        assertThat(r.shipFullName()).isEqualTo("Nguyễn A");
        assertThat(r.shipEmail()).as("giữ nguyên như nguồn: rỗng vẫn là rỗng (JSON API không đổi)").isEmpty();
        assertThat(r.shipNote()).as("thiếu trong nguồn → null").isNull();
        assertThat(r.totalPrice()).isEqualTo(new BigDecimal("428001.00"));
        assertThat(r.couponCode()).isEqualTo("WELCOME20");
        OrderImportRecord.Item it = r.items().get(0);
        assertThat(it.price()).isEqualTo(new BigDecimal("199000.50"));
        assertThat(it.size()).isEqualTo("M");
        assertThat(it.category()).as("chụp danh mục hiện tại của sản phẩm").isEqualTo("TEES");
        assertThat(r.createdAt()).isEqualTo(Instant.parse("2026-07-01T03:00:00.123Z"));
    }

    @Test
    void userDangChuoi_khachVangLai_sanPhamDaXoa() {
        OrderImportRecord asString = OrderDocumentMapper.map(base().append("user", "64b7f0c2a1b2c3d4e5f60002"), Map.of());
        assertThat(asString.userId()).isEqualTo("64b7f0c2a1b2c3d4e5f60002");
        assertThat(asString.items().get(0).category()).as("sản phẩm đã xóa → không có danh mục").isNull();

        Document guest = base();
        guest.remove("user");
        guest.append("isGuest", true);
        OrderImportRecord g = OrderDocumentMapper.map(guest, Map.of());
        assertThat(g.userId()).isNull();
        assertThat(g.guest()).isTrue();
    }

    @Test
    void duLieuSai_baoLoiRoRang_khongTuSua() {
        assertThatThrownBy(() -> OrderDocumentMapper.map(base().append("items", List.of()), Map.of())).hasMessageContaining("không có món");
        assertThatThrownBy(() -> OrderDocumentMapper.map(base().append("items",
                List.of(new Document("product", PRODUCT).append("qty", 0).append("price", 1))), Map.of())).hasMessageContaining("số lượng");
        assertThatThrownBy(() -> OrderDocumentMapper.map(base().append("orderStatus", "lost"), Map.of())).hasMessageContaining("trạng thái đơn");
        assertThatThrownBy(() -> OrderDocumentMapper.map(base().append("totalPrice", -5), Map.of())).hasMessageContaining("tổng tiền âm");
    }
}
