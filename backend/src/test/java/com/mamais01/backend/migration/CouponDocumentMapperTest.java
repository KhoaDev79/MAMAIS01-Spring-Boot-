package com.mamais01.backend.migration;

import com.mamais01.backend.coupon.dto.CouponImportRecord;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Date;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Đọc mã giảm giá MongoDB: dữ liệu thật trộn Double / Integer, có / không có expiresAt. */
class CouponDocumentMapperTest {

    private static Document base() {
        return new Document("_id", new ObjectId("64b7f0c2a1b2c3d4e5f6c001")).append("code", " welcome20 ")
                .append("description", "Giảm 20%").append("discountType", "percent").append("discountValue", 20.0)
                .append("minOrderValue", 200000.0).append("maxDiscount", 100000.0).append("maxUses", 1000)
                .append("usedCount", 1).append("usedBy", List.of("64b7f0c2a1b2c3d4e5f60001")).append("isActive", true)
                .append("createdAt", Date.from(Instant.parse("2026-06-30T11:03:23.000Z")))
                .append("updatedAt", Date.from(Instant.parse("2026-08-05T17:03:03.123Z")));
    }

    @Test
    void maPhanTram_nhuDuLieuThat() {
        CouponImportRecord r = CouponDocumentMapper.map(base());
        assertThat(r.code()).as("chuẩn hóa chữ in hoa, bỏ khoảng trắng").isEqualTo("WELCOME20");
        assertThat(r.discountValue()).isEqualByComparingTo("20");
        assertThat(r.minOrderValue()).isEqualTo(new BigDecimal("200000.00"));
        assertThat(r.maxDiscount()).isEqualByComparingTo("100000");
        assertThat(r.maxUses()).isEqualTo(1000);
        assertThat(r.usedCount()).isEqualTo(1);
        assertThat(r.usedByUserIds()).containsExactly("64b7f0c2a1b2c3d4e5f60001");
        assertThat(r.anonymousUses()).isZero();
        assertThat(r.perUserLimit()).as("C1: mỗi khách 1 lần").isEqualTo(1);
        assertThat(r.expiresAt()).isNull();
        assertThat(r.updatedAt()).isEqualTo(Instant.parse("2026-08-05T17:03:03.123Z"));
    }

    @Test
    void maCoDinh_soNguyen_khongGioiHanLuot() {
        Document d = base().append("discountType", "fixed").append("discountValue", 30000).append("minOrderValue", 150000)
                .append("maxDiscount", null).append("maxUses", null).append("usedCount", 0).append("usedBy", List.of());
        CouponImportRecord r = CouponDocumentMapper.map(d);
        assertThat(r.discountValue()).isEqualTo(new BigDecimal("30000.00"));
        assertThat(r.maxUses()).isNull();
        assertThat(r.maxDiscount()).isNull();
    }

    @Test
    void luotKhongRoAiDung_thanhLuotAnDanh_usedByThuaThiCatBot() {
        assertThat(CouponDocumentMapper.map(base().append("usedCount", 3)).anonymousUses()).isEqualTo(2);
        CouponImportRecord r = CouponDocumentMapper.map(base().append("usedCount", 1)
                .append("usedBy", List.of("64b7f0c2a1b2c3d4e5f60001", "64b7f0c2a1b2c3d4e5f60002")));
        assertThat(r.usedByUserIds()).hasSize(1);
        assertThat(r.anonymousUses()).isZero();
    }

    @Test
    void duLieuSaiNghiepVu_baoLoiRoRang_khongTuSua() {
        assertThatThrownBy(() -> CouponDocumentMapper.map(base().append("discountValue", 150.0))).hasMessageContaining("lớn hơn 100");
        assertThatThrownBy(() -> CouponDocumentMapper.map(base().append("maxUses", 1).append("usedCount", 2)))
                .hasMessageContaining("nhiều hơn số lượt");
        assertThatThrownBy(() -> CouponDocumentMapper.map(base().append("discountType", "gift"))).hasMessageContaining("loại giảm giá");
        assertThatThrownBy(() -> CouponDocumentMapper.map(base().append("code", " "))).hasMessageContaining("thiếu mã");
    }
}
