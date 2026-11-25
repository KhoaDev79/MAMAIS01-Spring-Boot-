package com.mamais01.backend.order.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Hạng theo tổng chi tiêu + % thanh tiến trình trong khoảng hạng (9.2). */
class MembershipRulesTest {

    static final List<MembershipService.Tier> TIERS = List.of(
            new MembershipService.Tier("BRONZE", "ĐỒNG", new BigDecimal("5000000"), new BigDecimal("5")),
            new MembershipService.Tier("SILVER", "BẠC", new BigDecimal("10000000"), new BigDecimal("7")),
            new MembershipService.Tier("GOLD", "VÀNG", new BigDecimal("20000000"), new BigDecimal("10")),
            new MembershipService.Tier("MAMAIS01", "MAMAIS01", new BigDecimal("50000000"), new BigDecimal("15")));

    private static String tier(String spend) {
        return MembershipService.tierFor(new BigDecimal(spend), TIERS).map(MembershipService.Tier::code).orElse("-");
    }

    @Test
    void hangTheoMoc_dungMocLaDat() {
        assertThat(tier("0")).isEqualTo("-");
        assertThat(tier("4999999")).isEqualTo("-");
        assertThat(tier("5000000")).isEqualTo("BRONZE");
        assertThat(tier("9999999.99")).isEqualTo("BRONZE");
        assertThat(tier("10000000")).isEqualTo("SILVER");
        assertThat(tier("20000000")).isEqualTo("GOLD");
        assertThat(tier("87722614")).isEqualTo("MAMAIS01");
    }

    @Test
    void tienDo_trongKhoangHangHienTai_denHangKe() {
        assertThat(MembershipService.progress(new BigDecimal("14000000"), TIERS.get(1), TIERS.get(2))).isEqualTo(40.0);
        assertThat(MembershipService.progress(new BigDecimal("3450000"), null, TIERS.get(0))).isEqualTo(69.0);
        assertThat(MembershipService.progress(new BigDecimal("0"), null, TIERS.get(0))).isEqualTo(0.0);
        assertThat(MembershipService.progress(new BigDecimal("60000000"), TIERS.get(3), null)).as("hạng cao nhất").isEqualTo(100.0);
    }

    /** Hàng khuyến mãi: mỗi món chỉ hưởng mức giảm CAO NHẤT giữa giá khuyến mãi và % hạng, không cộng dồn. */
    @Test
    void hangKhuyenMai_chiApPhanChenhKhiHangCoLoiHon() {
        BigDecimal ten = new BigDecimal("10");
        // Giá thường 1.000.000 → giảm 10% = 100.000 (như trước)
        assertThat(MembershipService.memberAmount(ten, new BigDecimal("1000000"), List.of())).isEqualByComparingTo("100000");
        // Sale 30% (1.000.000 → 700.000) tốt hơn hạng 10% (900.000) → không giảm thêm
        assertThat(MembershipService.memberAmount(ten, BigDecimal.ZERO,
                List.of(new MembershipService.SaleLine(new BigDecimal("1000000"), new BigDecimal("700000"), 1)))).isEqualByComparingTo("0");
        // Sale 5% (950.000) kém hạng 10% (900.000) → giảm thêm phần chênh 50.000 × 2 món
        assertThat(MembershipService.memberAmount(ten, BigDecimal.ZERO,
                List.of(new MembershipService.SaleLine(new BigDecimal("1000000"), new BigDecimal("950000"), 2)))).isEqualByComparingTo("100000");
        // Đơn trộn: 500.000 giá thường (−50.000) + món sale 30% (không giảm thêm)
        assertThat(MembershipService.memberAmount(ten, new BigDecimal("500000"),
                List.of(new MembershipService.SaleLine(new BigDecimal("1000000"), new BigDecimal("700000"), 1)))).isEqualByComparingTo("50000");
    }
}
